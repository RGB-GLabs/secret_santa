import crypto from "node:crypto";
import { AppError } from "../utils/app-error.js";
import type {
  CreatePaymentRecordInput,
  PaymentVerificationStatus,
  SubmitPaymentInput,
} from "../validators/payment.validator.js";
import { notificationService } from "./notification.service.js";

export interface PaymentRecord {
  id: string;
  groupId: string;
  participantId: string;
  userId: string | null;
  amount: number;
  currency: string;
  provider: string;
  status: PaymentVerificationStatus;
  transactionReference: string | null;
  receiptUrl: string | null;
  receiptFileName: string | null;
  receiptMimeType: string | null;
  receiptSizeBytes: number | null;
  submittedAt: string | null;
  verifiedByUserId: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GroupPaymentSummary {
  groupId: string;
  totalParticipants: number;
  expectedAmount: number;
  collectedAmount: number;
  verifiedCount: number;
  pendingCount: number;
  rejectedCount: number;
  unpaidCount: number;
}

export interface GroupPaymentContext {
  groupId: string;
  groupName: string;
  ownerUserId: string;
  paymentRequired: boolean;
}

/**
 * Future payment provider adapter contract (e.g., Payo API / webhooks).
 */
export interface PaymentProviderAdapter {
  readonly providerName: string;
  verifyWebhookSignature(payload: string, signature: string): boolean;
  createCheckoutReference(params: {
    groupId: string;
    participantId: string;
    amount: number;
    currency: string;
  }): Promise<{ reference: string; instructions: string }>;
}

export class PayoProviderAdapter implements PaymentProviderAdapter {
  readonly providerName = "Payo";

  constructor(private readonly webhookSecret: string = "") {}

  verifyWebhookSignature(payload: string, signature: string): boolean {
    if (!this.webhookSecret || !signature) return false;
    const expected = crypto
      .createHmac("sha256", this.webhookSecret)
      .update(payload)
      .digest("hex");
    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    return (
      sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)
    );
  }

  async createCheckoutReference(params: {
    groupId: string;
    participantId: string;
    amount: number;
    currency: string;
  }): Promise<{ reference: string; instructions: string }> {
    const token = crypto.randomBytes(3).toString("hex").toUpperCase();
    const reference = `PAYO-${token}`;
    return {
      reference,
      instructions: `Send ${params.amount} ${params.currency} via Payo using reference ${reference}.`,
    };
  }
}

export interface PaymentRepository {
  getGroupContext(groupId: string): Promise<GroupPaymentContext | null>;
  findById(paymentId: string): Promise<PaymentRecord | null>;
  findByGroupAndParticipant(
    groupId: string,
    participantId: string,
  ): Promise<PaymentRecord | null>;
  findByGroupAndUser(
    groupId: string,
    userId: string,
  ): Promise<PaymentRecord | null>;
  listByGroup(
    groupId: string,
    status?: PaymentVerificationStatus,
  ): Promise<PaymentRecord[]>;
  listByUser(userId: string): Promise<PaymentRecord[]>;
  create(
    groupId: string,
    input: CreatePaymentRecordInput,
  ): Promise<PaymentRecord>;
  save(record: PaymentRecord): Promise<PaymentRecord>;
}

export class InMemoryPaymentRepository implements PaymentRepository {
  private readonly groups = new Map<string, GroupPaymentContext>();
  private readonly records = new Map<string, PaymentRecord>();

  seedGroup(ctx: GroupPaymentContext): void {
    this.groups.set(ctx.groupId, ctx);
  }

  clear(): void {
    this.groups.clear();
    this.records.clear();
  }

  async getGroupContext(groupId: string): Promise<GroupPaymentContext | null> {
    return this.groups.get(groupId) ?? null;
  }

  async findById(paymentId: string): Promise<PaymentRecord | null> {
    return this.records.get(paymentId) ?? null;
  }

  async findByGroupAndParticipant(
    groupId: string,
    participantId: string,
  ): Promise<PaymentRecord | null> {
    return (
      Array.from(this.records.values()).find(
        (r) => r.groupId === groupId && r.participantId === participantId,
      ) ?? null
    );
  }

  async findByGroupAndUser(
    groupId: string,
    userId: string,
  ): Promise<PaymentRecord | null> {
    return (
      Array.from(this.records.values()).find(
        (r) => r.groupId === groupId && r.userId === userId,
      ) ?? null
    );
  }

  async listByGroup(
    groupId: string,
    status?: PaymentVerificationStatus,
  ): Promise<PaymentRecord[]> {
    return Array.from(this.records.values())
      .filter((r) => {
        if (r.groupId !== groupId) return false;
        if (status && r.status !== status) return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }

  async listByUser(userId: string): Promise<PaymentRecord[]> {
    return Array.from(this.records.values())
      .filter((r) => r.userId === userId)
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }

  async create(
    groupId: string,
    input: CreatePaymentRecordInput,
  ): Promise<PaymentRecord> {
    const now = new Date().toISOString();
    const record: PaymentRecord = {
      id: `pay_${crypto.randomUUID()}`,
      groupId,
      participantId: input.participantId,
      userId: input.userId ?? null,
      amount: input.amount,
      currency: input.currency ?? "ETB",
      provider: input.provider ?? "Payo",
      status: "UNPAID",
      transactionReference: null,
      receiptUrl: null,
      receiptFileName: null,
      receiptMimeType: null,
      receiptSizeBytes: null,
      submittedAt: null,
      verifiedByUserId: null,
      verifiedAt: null,
      rejectedAt: null,
      rejectionReason: null,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(record.id, record);
    return record;
  }

  async save(record: PaymentRecord): Promise<PaymentRecord> {
    record.updatedAt = new Date().toISOString();
    this.records.set(record.id, record);
    return record;
  }
}

export class PaymentService {
  constructor(
    private readonly repo: PaymentRepository,
    public readonly providerAdapter: PaymentProviderAdapter,
  ) {}

  private async requireAdminContext(
    actorUserId: string,
    groupId: string,
  ): Promise<GroupPaymentContext> {
    const group = await this.repo.getGroupContext(groupId);
    if (!group) {
      throw new AppError("Group not found", 404);
    }
    if (group.ownerUserId !== actorUserId) {
      throw new AppError(
        "Only the group administrator can manage group payments",
        403,
      );
    }
    return group;
  }

  async createPaymentRecord(
    actorUserId: string,
    groupId: string,
    input: CreatePaymentRecordInput,
  ): Promise<PaymentRecord> {
    await this.requireAdminContext(actorUserId, groupId);
    const existing = await this.repo.findByGroupAndParticipant(
      groupId,
      input.participantId,
    );
    if (existing) {
      throw new AppError(
        "Payment record already exists for this participant",
        409,
      );
    }
    return this.repo.create(groupId, input);
  }

  async getMyPaymentForGroup(
    userId: string,
    groupId: string,
  ): Promise<PaymentRecord> {
    const group = await this.repo.getGroupContext(groupId);
    if (!group) {
      throw new AppError("Group not found", 404);
    }
    const record = await this.repo.findByGroupAndUser(groupId, userId);
    if (!record) {
      throw new AppError("Payment record not found for your account", 404);
    }
    return record;
  }

  async getUserPaymentHistory(userId: string): Promise<PaymentRecord[]> {
    return this.repo.listByUser(userId);
  }

  async submitPayment(
    actorUserId: string,
    groupId: string,
    paymentId: string,
    input: SubmitPaymentInput,
  ): Promise<PaymentRecord> {
    const group = await this.repo.getGroupContext(groupId);
    if (!group) {
      throw new AppError("Group not found", 404);
    }

    const record = await this.repo.findById(paymentId);
    if (!record || record.groupId !== groupId) {
      throw new AppError("Payment record not found", 404);
    }
    if (record.userId !== actorUserId) {
      throw new AppError(
        "You are not authorized to submit this payment",
        403,
      );
    }
    if (record.status === "VERIFIED") {
      throw new AppError("This payment has already been verified", 400);
    }

    record.status = "PENDING_VERIFICATION";
    record.transactionReference = input.transactionReference.trim();
    record.receiptUrl = input.receiptUrl ?? null;
    record.receiptFileName = input.receiptFileName ?? null;
    record.receiptMimeType = input.receiptMimeType ?? null;
    record.receiptSizeBytes = input.receiptSizeBytes ?? null;
    record.submittedAt = new Date().toISOString();
    record.rejectedAt = null;
    record.rejectionReason = null;

    const saved = await this.repo.save(record);

    await notificationService.notifyPaymentStatus({
      userId: group.ownerUserId,
      groupId: group.groupId,
      groupName: group.groupName,
      status: "SUBMITTED",
    });

    return saved;
  }

  async listGroupPayments(
    actorUserId: string,
    groupId: string,
    status?: PaymentVerificationStatus,
  ): Promise<PaymentRecord[]> {
    await this.requireAdminContext(actorUserId, groupId);
    return this.repo.listByGroup(groupId, status);
  }

  async getGroupPaymentSummary(
    actorUserId: string,
    groupId: string,
  ): Promise<GroupPaymentSummary> {
    await this.requireAdminContext(actorUserId, groupId);
    const records = await this.repo.listByGroup(groupId);

    const verifiedCount = records.filter((r) => r.status === "VERIFIED").length;
    const pendingCount = records.filter(
      (r) => r.status === "PENDING_VERIFICATION",
    ).length;
    const rejectedCount = records.filter((r) => r.status === "REJECTED").length;
    const unpaidCount = records.filter((r) => r.status === "UNPAID").length;
    const expectedAmount = records.reduce((sum, r) => sum + r.amount, 0);
    const collectedAmount = records
      .filter((r) => r.status === "VERIFIED")
      .reduce((sum, r) => sum + r.amount, 0);

    return {
      groupId,
      totalParticipants: records.length,
      expectedAmount,
      collectedAmount,
      verifiedCount,
      pendingCount,
      rejectedCount,
      unpaidCount,
    };
  }

  /**
   * Manual admin approval.
   * Enforces: unsubmitted/unpaid/rejected payments CANNOT be approved directly.
   */
  async approvePayment(
    actorUserId: string,
    groupId: string,
    paymentId: string,
  ): Promise<PaymentRecord> {
    const group = await this.requireAdminContext(actorUserId, groupId);
    const record = await this.repo.findById(paymentId);
    if (!record || record.groupId !== groupId) {
      throw new AppError("Payment record not found", 404);
    }

    if (record.status !== "PENDING_VERIFICATION") {
      throw new AppError(
        `Only payments pending verification can be approved (current status: ${record.status})`,
        400,
      );
    }

    record.status = "VERIFIED";
    record.verifiedByUserId = actorUserId;
    record.verifiedAt = new Date().toISOString();
    record.rejectedAt = null;
    record.rejectionReason = null;

    const saved = await this.repo.save(record);

    if (saved.userId) {
      await notificationService.notifyPaymentStatus({
        userId: saved.userId,
        groupId: group.groupId,
        groupName: group.groupName,
        status: "VERIFIED",
      });
    }

    return saved;
  }

  async rejectPayment(
    actorUserId: string,
    groupId: string,
    paymentId: string,
    reason: string,
  ): Promise<PaymentRecord> {
    const group = await this.requireAdminContext(actorUserId, groupId);
    const record = await this.repo.findById(paymentId);
    if (!record || record.groupId !== groupId) {
      throw new AppError("Payment record not found", 404);
    }

    if (record.status !== "PENDING_VERIFICATION") {
      throw new AppError(
        `Only payments pending verification can be rejected (current status: ${record.status})`,
        400,
      );
    }

    record.status = "REJECTED";
    record.rejectedAt = new Date().toISOString();
    record.rejectionReason = reason.trim();

    const saved = await this.repo.save(record);

    if (saved.userId) {
      await notificationService.notifyPaymentStatus({
        userId: saved.userId,
        groupId: group.groupId,
        groupName: group.groupName,
        status: "REJECTED",
        reason: saved.rejectionReason ?? undefined,
      });
    }

    return saved;
  }
}

export const defaultPaymentRepo = new InMemoryPaymentRepository();
export const payoProviderAdapter = new PayoProviderAdapter();
export const paymentService = new PaymentService(
  defaultPaymentRepo,
  payoProviderAdapter,
);
