import crypto from "node:crypto";
import { prisma } from "../config/database.js";
import { env } from "../config/env.js";
import { Prisma, type Payment as PrismaPayment } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { normalizeTelebirrReference } from "../utils/telebirr.js";
import type {
  CreatePaymentRecordInput,
  PaymentMethod,
  PaymentVerificationStatus,
  SubmitPaymentInput,
} from "../validators/payment.validator.js";
import { notificationService } from "./notification.service.js";
import { verifyEtService } from "./verify-et.service.js";

function buildVerifyEtNote(requestId?: string): string {
  return requestId ? `Verified via Verify.ET (requestId: ${requestId})` : "Verified via Verify.ET";
}

function normalizePaymentMethod(_value: string | null | undefined): PaymentMethod {
  return "telebirr";
}

function getSettlementAccount(_method: PaymentMethod): string {
  return env.TELEBIRR_ACCOUNT_NUMBER;
}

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
  verificationNotes: string | null;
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
  adminUserIds?: string[];
  paymentRequired: boolean;
  paymentProvider?: string | null;
}

export interface PaymentRepository {
  getGroupContext(groupId: string): Promise<GroupPaymentContext | null>;
  findById(paymentId: string): Promise<PaymentRecord | null>;
  findByGroupAndParticipant(groupId: string, participantId: string): Promise<PaymentRecord | null>;
  findByGroupAndUser(groupId: string, userId: string): Promise<PaymentRecord | null>;
  findByTransactionReference(transactionReference: string): Promise<PaymentRecord | null>;
  findRegistrationPaymentByTxnId?(txnId: string): Promise<{ id: string } | null>;
  listByGroup(groupId: string, status?: PaymentVerificationStatus): Promise<PaymentRecord[]>;
  listByUser(userId: string): Promise<PaymentRecord[]>;
  create(groupId: string, input: CreatePaymentRecordInput): Promise<PaymentRecord>;
  findUserEmail(userId: string): Promise<string | null>;
  ensureRecordsForGroup?(groupId: string, onlyUserId?: string): Promise<void>;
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

  async findByGroupAndUser(groupId: string, userId: string): Promise<PaymentRecord | null> {
    return (
      Array.from(this.records.values()).find((r) => r.groupId === groupId && r.userId === userId) ??
      null
    );
  }

  async findByTransactionReference(transactionReference: string): Promise<PaymentRecord | null> {
    return (
      Array.from(this.records.values()).find(
        (r) => r.transactionReference === transactionReference,
      ) ?? null
    );
  }

  async listByGroup(groupId: string, status?: PaymentVerificationStatus): Promise<PaymentRecord[]> {
    return Array.from(this.records.values())
      .filter((r) => {
        if (r.groupId !== groupId) return false;
        if (status && r.status !== status) return false;
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async listByUser(userId: string): Promise<PaymentRecord[]> {
    return Array.from(this.records.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async create(groupId: string, input: CreatePaymentRecordInput): Promise<PaymentRecord> {
    const now = new Date().toISOString();
    const record: PaymentRecord = {
      id: `pay_${crypto.randomUUID()}`,
      groupId,
      participantId: input.participantId,
      userId: input.userId ?? null,
      amount: input.amount,
      currency: input.currency ?? "ETB",
      provider: input.provider ?? "telebirr",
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
      verificationNotes: null,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(record.id, record);
    return record;
  }

  async findUserEmail(_userId: string): Promise<string | null> {
    return null;
  }

  async ensureRecordsForGroup(groupId: string, onlyUserId?: string): Promise<void> {
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      select: { participationFee: true, currency: true, paymentProvider: true },
    });
    const fee = group?.participationFee ? Number(group.participationFee) : 0;
    if (!group || !Number.isFinite(fee) || fee <= 0) {
      return;
    }

    const participants = await prisma.participant.findMany({
      where: { groupId },
      select: { id: true, userId: true, registrationStatus: true },
    });

    const existing = await this.listByGroup(groupId);
    const existingByParticipant = new Set(existing.map((r) => r.participantId));

    for (const p of participants) {
      if (p.registrationStatus === "LEFT") continue;
      if (onlyUserId && p.userId !== onlyUserId) continue;
      if (existingByParticipant.has(p.id)) continue;

      try {
        await this.create(groupId, {
          participantId: p.id,
          userId: p.userId ?? null,
          amount: Math.round(fee),
          currency: group.currency || "ETB",
          provider: normalizePaymentMethod(group.paymentProvider),
        });
      } catch (err) {
        // Ignore duplicate payment record conflicts from concurrent calls.
        if (!(err instanceof AppError && err.statusCode === 409)) {
          throw err;
        }
      }
    }
  }

  async save(record: PaymentRecord): Promise<PaymentRecord> {
    record.updatedAt = new Date().toISOString();
    this.records.set(record.id, record);
    return record;
  }
}

export class PaymentService {
  constructor(private readonly repo: PaymentRepository) {}

  private async requireAdminContext(
    actorUserId: string,
    groupId: string,
  ): Promise<GroupPaymentContext> {
    const group = await this.repo.getGroupContext(groupId);
    if (!group) {
      throw new AppError("Group not found", 404);
    }
    if (
      group.ownerUserId !== actorUserId &&
      !(group.adminUserIds?.includes(actorUserId) ?? false)
    ) {
      throw new AppError("Only the group administrator can manage group payments", 403);
    }
    return group;
  }

  async createPaymentRecord(
    actorUserId: string,
    groupId: string,
    input: CreatePaymentRecordInput,
  ): Promise<PaymentRecord> {
    await this.requireAdminContext(actorUserId, groupId);
    const existing = await this.repo.findByGroupAndParticipant(groupId, input.participantId);
    if (existing) {
      throw new AppError("Payment record already exists for this participant", 409);
    }
    return this.repo.create(groupId, input);
  }

  async getMyPaymentForGroup(userId: string, groupId: string): Promise<PaymentRecord> {
    const group = await this.repo.getGroupContext(groupId);
    if (!group) {
      throw new AppError("Group not found", 404);
    }
    await this.repo.ensureRecordsForGroup?.(groupId, userId);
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
      throw new AppError("You are not authorized to submit this payment", 403);
    }
    if (record.status === "VERIFIED") {
      throw new AppError("This payment has already been verified", 400);
    }

    const normalizedRef = normalizeTelebirrReference(input.transactionReference);
    const paymentMethod: PaymentMethod = "telebirr";
    const [existingRef, existingRegRef] = await Promise.all([
      this.repo.findByTransactionReference(normalizedRef),
      this.repo.findRegistrationPaymentByTxnId?.(normalizedRef) ?? Promise.resolve(null),
    ]);
    if ((existingRef && existingRef.id !== record.id) || existingRegRef) {
      throw new AppError("This Telebirr transaction ID has already been submitted", 409);
    }

    record.status = "PENDING_VERIFICATION";
    record.provider = paymentMethod;
    record.transactionReference = normalizedRef;
    record.receiptUrl = input.receiptUrl ?? null;
    record.receiptFileName = input.receiptFileName ?? null;
    record.receiptMimeType = input.receiptMimeType ?? null;
    record.receiptSizeBytes = input.receiptSizeBytes ?? null;
    record.submittedAt = new Date().toISOString();
    record.rejectedAt = null;
    record.rejectionReason = null;

    const saved = await this.repo.save(record);

    const ownerEmail = await this.repo.findUserEmail(group.ownerUserId);
    await notificationService.notifyPaymentStatus({
      userId: group.ownerUserId,
      recipientEmail: ownerEmail ?? undefined,
      groupId: group.groupId,
      groupName: group.groupName,
      status: "SUBMITTED",
    });

    const verification = await verifyEtService.verifyPayment({
      paymentMethod,
      transactionId: normalizedRef,
      expectedAmount: saved.amount,
      expectedCurrency: saved.currency,
      settlementAccount: getSettlementAccount(paymentMethod),
      idempotencyKey: `group-payment-${saved.id}-${paymentMethod}-${normalizedRef}`,
    });

    if (verification.status === "verified") {
      const canonicalCandidates = Array.from(
        new Set(
          [verification.receiptNumber, verification.referenceNumber]
            .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
            .map((v) => normalizeTelebirrReference(v)),
        ),
      );
      for (const candidate of canonicalCandidates) {
        if (candidate === normalizedRef) continue;
        const [otherGroup, otherReg] = await Promise.all([
          this.repo.findByTransactionReference(candidate),
          this.repo.findRegistrationPaymentByTxnId?.(candidate) ?? Promise.resolve(null),
        ]);
        if ((otherGroup && otherGroup.id !== record.id) || otherReg) {
          record.status = "REJECTED";
          record.rejectedAt = new Date().toISOString();
          record.rejectionReason =
            "This Telebirr transaction ID has already been used for another payment";
          await this.repo.save(record);
          throw new AppError("This Telebirr transaction ID has already been submitted", 409);
        }
      }

      record.status = "VERIFIED";
      record.verifiedAt = new Date().toISOString();
      record.rejectedAt = null;
      record.rejectionReason = null;
      record.verificationNotes = buildVerifyEtNote(verification.requestId);

      const verified = await this.repo.save(record);

      if (verified.userId) {
        const recipientEmail = await this.repo.findUserEmail(verified.userId);
        await notificationService.notifyPaymentStatus({
          userId: verified.userId,
          recipientEmail: recipientEmail ?? undefined,
          groupId: group.groupId,
          groupName: group.groupName,
          status: "VERIFIED",
        });
      }

      return verified;
    }

    if (verification.status === "rejected") {
      const reason = verification.reason ?? "Verify.ET could not verify this payment";
      record.status = "REJECTED";
      record.rejectedAt = new Date().toISOString();
      record.rejectionReason = reason;
      record.verificationNotes = `Verify.ET rejected submission: ${reason}`;

      const rejected = await this.repo.save(record);

      if (rejected.userId) {
        const recipientEmail = await this.repo.findUserEmail(rejected.userId);
        await notificationService.notifyPaymentStatus({
          userId: rejected.userId,
          recipientEmail: recipientEmail ?? undefined,
          groupId: group.groupId,
          groupName: group.groupName,
          status: "REJECTED",
          reason,
        });
      }

      return rejected;
    }

    if (env.NODE_ENV !== "test") {
      console.warn(
        `[Payment] Verify.ET unavailable for payment ${saved.id}: ${verification.reason ?? "unknown error"}`,
      );
    }

    return saved;
  }

  async listGroupPayments(
    actorUserId: string,
    groupId: string,
    status?: PaymentVerificationStatus,
  ): Promise<PaymentRecord[]> {
    await this.requireAdminContext(actorUserId, groupId);
    await this.repo.ensureRecordsForGroup?.(groupId);
    return this.repo.listByGroup(groupId, status);
  }

  async getGroupPaymentSummary(actorUserId: string, groupId: string): Promise<GroupPaymentSummary> {
    await this.requireAdminContext(actorUserId, groupId);
    await this.repo.ensureRecordsForGroup?.(groupId);
    const records = await this.repo.listByGroup(groupId);

    const verifiedCount = records.filter((r) => r.status === "VERIFIED").length;
    const pendingCount = records.filter((r) => r.status === "PENDING_VERIFICATION").length;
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
}

function toPaymentRecord(row: PrismaPayment): PaymentRecord {
  return {
    id: row.id,
    groupId: row.groupId,
    participantId: row.participantId,
    userId: row.userId,
    amount: row.amount,
    currency: row.currency,
    provider: row.provider,
    status: row.status,
    transactionReference: row.transactionReference,
    receiptUrl: row.receiptUrl,
    receiptFileName: row.receiptFileName,
    receiptMimeType: row.receiptMimeType,
    receiptSizeBytes: row.receiptSizeBytes,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    verifiedByUserId: row.verifiedByUserId,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    rejectedAt: row.rejectedAt ? row.rejectedAt.toISOString() : null,
    rejectionReason: row.rejectionReason,
    verificationNotes: row.verificationNotes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toParticipantPaymentStatus(status: PaymentVerificationStatus): string {
  switch (status) {
    case "VERIFIED":
      return "PAID";
    case "PENDING_VERIFICATION":
      return "PENDING";
    case "REJECTED":
      return "REJECTED";
    case "UNPAID":
    default:
      return "UNPAID";
  }
}

export class PrismaPaymentRepository implements PaymentRepository {
  async getGroupContext(groupId: string): Promise<GroupPaymentContext | null> {
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        memberships: {
          select: { userId: true, role: true },
        },
      },
    });
    if (!group) return null;

    const adminUserIds = group.memberships.filter((m) => m.role === "ADMIN").map((m) => m.userId);

    return {
      groupId: group.id,
      groupName: group.name,
      ownerUserId: group.createdById,
      adminUserIds,
      paymentRequired: group.participationFee !== null && Number(group.participationFee) > 0,
      paymentProvider: group.paymentProvider,
    };
  }

  async findById(paymentId: string): Promise<PaymentRecord | null> {
    const row = await prisma.payment.findUnique({ where: { id: paymentId } });
    return row ? toPaymentRecord(row) : null;
  }

  async findByGroupAndParticipant(
    groupId: string,
    participantId: string,
  ): Promise<PaymentRecord | null> {
    const row = await prisma.payment.findUnique({
      where: { groupId_participantId: { groupId, participantId } },
    });
    return row ? toPaymentRecord(row) : null;
  }

  async findByGroupAndUser(groupId: string, userId: string): Promise<PaymentRecord | null> {
    const row = await prisma.payment.findFirst({
      where: { groupId, userId },
    });
    return row ? toPaymentRecord(row) : null;
  }

  async findByTransactionReference(transactionReference: string): Promise<PaymentRecord | null> {
    const row = await prisma.payment.findUnique({
      where: { transactionReference },
    });
    return row ? toPaymentRecord(row) : null;
  }

  async findRegistrationPaymentByTxnId(txnId: string): Promise<{ id: string } | null> {
    return prisma.registrationPayment.findUnique({
      where: { transactionId: txnId },
      select: { id: true },
    });
  }

  async listByGroup(groupId: string, status?: PaymentVerificationStatus): Promise<PaymentRecord[]> {
    const rows = await prisma.payment.findMany({
      where: {
        groupId,
        ...(status ? { status } : {}),
      },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(toPaymentRecord);
  }

  async listByUser(userId: string): Promise<PaymentRecord[]> {
    const rows = await prisma.payment.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    return rows.map(toPaymentRecord);
  }

  async create(groupId: string, input: CreatePaymentRecordInput): Promise<PaymentRecord> {
    const participant = await prisma.participant.findUnique({
      where: { id: input.participantId },
      select: { id: true, groupId: true, userId: true },
    });
    if (!participant || participant.groupId !== groupId) {
      throw new AppError("Participant not found in this group", 404);
    }

    try {
      const created = await prisma.payment.create({
        data: {
          groupId,
          participantId: input.participantId,
          userId: input.userId ?? participant.userId ?? null,
          amount: input.amount,
          currency: input.currency ?? "ETB",
          provider: input.provider ?? "telebirr",
          status: "UNPAID",
        },
      });
      return toPaymentRecord(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("Payment record already exists for this participant", 409);
      }
      throw error;
    }
  }

  async findUserEmail(userId: string): Promise<string | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return user?.email ?? null;
  }

  async ensureRecordsForGroup(groupId: string, onlyUserId?: string): Promise<void> {
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      select: { participationFee: true, currency: true, paymentProvider: true },
    });
    const fee = group?.participationFee ? Number(group.participationFee) : 0;
    if (!group || !Number.isFinite(fee) || fee <= 0) {
      return;
    }

    const participants = await prisma.participant.findMany({
      where: { groupId },
      select: { id: true, userId: true, registrationStatus: true },
    });

    const existing = await this.listByGroup(groupId);
    const existingByParticipant = new Set(existing.map((r) => r.participantId));

    for (const p of participants) {
      if (p.registrationStatus === "LEFT") continue;
      if (onlyUserId && p.userId !== onlyUserId) continue;
      if (existingByParticipant.has(p.id)) continue;

      try {
        await this.create(groupId, {
          participantId: p.id,
          userId: p.userId ?? null,
          amount: Math.round(fee),
          currency: group.currency || "ETB",
          provider: normalizePaymentMethod(group.paymentProvider),
        });
      } catch (err) {
        // Ignore duplicate payment record conflicts from concurrent calls.
        if (!(err instanceof AppError && err.statusCode === 409)) {
          throw err;
        }
      }
    }
  }

  async save(record: PaymentRecord): Promise<PaymentRecord> {
    try {
      const updated = await prisma.$transaction(async (tx) => {
        const saved = await tx.payment.update({
          where: { id: record.id },
          data: {
            status: record.status,
            provider: record.provider,
            transactionReference: record.transactionReference,
            receiptUrl: record.receiptUrl,
            receiptFileName: record.receiptFileName,
            receiptMimeType: record.receiptMimeType,
            receiptSizeBytes: record.receiptSizeBytes,
            submittedAt: record.submittedAt ? new Date(record.submittedAt) : null,
            verifiedByUserId: record.verifiedByUserId,
            verifiedAt: record.verifiedAt ? new Date(record.verifiedAt) : null,
            rejectedAt: record.rejectedAt ? new Date(record.rejectedAt) : null,
            rejectionReason: record.rejectionReason,
            verificationNotes: record.verificationNotes,
          },
        });

        await tx.participant.update({
          where: { id: record.participantId },
          data: { paymentStatus: toParticipantPaymentStatus(record.status) },
        });

        return saved;
      });

      return toPaymentRecord(updated);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("This Telebirr transaction ID has already been submitted", 409);
      }
      throw error;
    }
  }
}

export const defaultPaymentRepo = new PrismaPaymentRepository();
export const paymentService = new PaymentService(defaultPaymentRepo);
