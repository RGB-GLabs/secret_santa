import { apiClient, getAccessToken, USE_MOCK_SERVICES } from "@/services/api/apiClient";
import * as mockPaymentService from "@/services/mock/paymentService";
import type {
  Group,
  Participant,
  PaymentMethod,
  PaymentRecord,
  PaymentSummary,
  PaymentVerificationStatus,
  SubmitPaymentInput,
  User,
} from "@/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function canUsePaymentBackend(groupId?: string): boolean {
  if (USE_MOCK_SERVICES || !getAccessToken()) return false;
  return groupId === undefined || UUID_REGEX.test(groupId);
}

// ── Group Payment Mapping ─────────────────────────────────────────────────────

interface BackendGroupPayment {
  id: string;
  groupId: string;
  participantId: string;
  userId: string | null;
  amount: number;
  currency: string;
  provider: string;
  status: "UNPAID" | "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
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

function mapStatusToClient(status: BackendGroupPayment["status"]): PaymentVerificationStatus {
  switch (status) {
    case "PENDING_VERIFICATION":
      return "pending_verification";
    case "VERIFIED":
      return "verified";
    case "REJECTED":
      return "rejected";
    case "UNPAID":
    default:
      return "unpaid";
  }
}

function toClientPaymentRecord(
  row: BackendGroupPayment,
  participants: Participant[]
): PaymentRecord {
  const matched =
    participants.find((p) => p.id === row.participantId) ??
    (row.userId ? participants.find((p) => p.userId === row.userId) : undefined);

  return {
    id: row.id,
    groupId: row.groupId,
    participantRowId: row.participantId,
    participantId: matched?.participantId ?? row.participantId.slice(0, 8).toUpperCase(),
    participantName: matched?.fullName ?? "Group Participant",
    participantEmail: matched?.email ?? null,
    userId: row.userId,
    amount: row.amount,
    currency: "ETB",
    provider: row.provider === "cbe" ? "cbe" : row.provider === "Payo" ? "Payo" : "telebirr",
    status: mapStatusToClient(row.status),
    transactionReference: row.transactionReference,
    receiptImageUrl: row.receiptUrl,
    receiptFileName: row.receiptFileName,
    submittedAt: row.submittedAt,
    verifiedAt: row.verifiedAt,
    rejectedAt: row.rejectedAt,
    rejectionReason: row.rejectionReason,
  };
}

export async function getPaymentsForGroup(
  group: Group,
  participants: Participant[]
): Promise<PaymentRecord[]> {
  if (!canUsePaymentBackend(group.id)) {
    return mockPaymentService.getPaymentsForGroup(group, participants);
  }

  const data = await apiClient.requestData<{ payments: BackendGroupPayment[] }>(
    `/payments/groups/${group.id}`
  );
  return data.payments.map((row) => toClientPaymentRecord(row, participants));
}

export async function getMyPayment(
  group: Group,
  participants: Participant[],
  user: User
): Promise<PaymentRecord | null> {
  if (!canUsePaymentBackend(group.id)) {
    return mockPaymentService.getMyPayment(group, participants, user);
  }

  try {
    const data = await apiClient.requestData<{ payment: BackendGroupPayment }>(
      `/payments/groups/${group.id}/me`
    );
    return toClientPaymentRecord(data.payment, participants);
  } catch {
    return null;
  }
}

export function getPaymentSummary(records: PaymentRecord[]): PaymentSummary {
  return mockPaymentService.getPaymentSummary(records);
}

export interface SubmitGroupPaymentPayload extends SubmitPaymentInput {
  receiptMimeType?: string | null;
  receiptSizeBytes?: number | null;
}

export async function submitGroupPayment(
  user: User,
  group: Group,
  participants: Participant[],
  myPaymentId: string | null,
  input: SubmitGroupPaymentPayload
): Promise<PaymentRecord> {
  if (!canUsePaymentBackend(group.id)) {
    return mockPaymentService.submitPayment(user, group, participants, input);
  }

  if (!myPaymentId) {
    throw new Error("No payment record found for your participant account.");
  }

  const body: Record<string, unknown> = {
    transactionReference: input.transactionReference.trim().toUpperCase(),
    receiptUrl: input.receiptImageUrl ?? null,
    receiptFileName: input.receiptFileName ?? null,
  };
  if (input.paymentMethod) {
    body.paymentMethod = input.paymentMethod;
  }
  if (input.receiptMimeType) {
    body.receiptMimeType = input.receiptMimeType;
  }
  if (input.receiptSizeBytes && input.receiptSizeBytes > 0) {
    body.receiptSizeBytes = input.receiptSizeBytes;
  }

  const data = await apiClient.requestData<{ payment: BackendGroupPayment }>(
    `/payments/groups/${group.id}/${myPaymentId}/submit`,
    { method: "POST", body }
  );
  return toClientPaymentRecord(data.payment, participants);
}

// ── 30 ETB Registration Payment (Verify.ET — Telebirr or CBE) ───────────────

export type RegistrationPaymentStatus = "PENDING" | "PENDING_VERIFICATION" | "PAID" | "REJECTED";

export interface RegistrationPaymentView {
  id: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  status: RegistrationPaymentStatus;
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  statusToken?: string;
}

export interface PaymentInstructions {
  paymentMethod: PaymentMethod;
  amount: number;
  currency: string;
  accountNumber: string;
  accountName: string;
  instructions: string;
}

export type TelebirrPaymentInstructions = PaymentInstructions;

export interface RegistrationStatusLookupResult {
  payment: RegistrationPaymentView;
  account: {
    registrationPaymentStatus: "NOT_REQUIRED" | "PENDING" | "VERIFIED";
    isActive: boolean;
    isEmailVerified: boolean;
  };
  paymentInstructions: PaymentInstructions | null;
  paymentOptions: Record<PaymentMethod, PaymentInstructions>;
}

export interface AdminRegistrationPaymentView {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  status: RegistrationPaymentStatus;
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  reviewedByAdminId: string | null;
  rejectionReason: string | null;
  verificationNotes: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
    isEmailVerified: boolean;
    registrationPaymentStatus: "NOT_REQUIRED" | "PENDING" | "VERIFIED";
  };
  reviewedByAdmin: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
}

export interface PendingRegistrationSession {
  email: string;
  statusToken?: string;
  payment?: RegistrationPaymentView;
  instructions?: PaymentInstructions | null;
  paymentOptions?: Record<PaymentMethod, PaymentInstructions> | null;
}

const PENDING_REG_KEY = "santa_pending_reg_payment";

export function savePendingRegistrationSession(session: PendingRegistrationSession): void {
  try {
    sessionStorage.setItem(PENDING_REG_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage unavailability
  }
}

export function readPendingRegistrationSession(): PendingRegistrationSession | null {
  try {
    const raw = sessionStorage.getItem(PENDING_REG_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingRegistrationSession;
  } catch {
    return null;
  }
}

export function clearPendingRegistrationSession(): void {
  try {
    sessionStorage.removeItem(PENDING_REG_KEY);
  } catch {
    // Ignore
  }
}

export async function getRegistrationPaymentStatus(
  statusToken: string
): Promise<RegistrationStatusLookupResult> {
  return apiClient.requestData<RegistrationStatusLookupResult>(
    `/payments/registration/status?token=${encodeURIComponent(statusToken)}`,
    { skipAuthRefresh: true }
  );
}

export async function resumeRegistrationPayment(
  input: { statusToken: string } | { email: string; password: string }
): Promise<{
  registrationStatus: "PENDING_PAYMENT";
  payment: RegistrationPaymentView;
  paymentInstructions: PaymentInstructions;
  paymentOptions: Record<PaymentMethod, PaymentInstructions>;
}> {
  return apiClient.requestData("/payments/registration/resume", {
    method: "POST",
    body: input,
    skipAuthRefresh: true,
  });
}

export async function submitRegistrationTransaction(
  input:
    | {
        statusToken: string;
        transactionId: string;
        paymentMethod?: PaymentMethod;
      }
    | {
        email: string;
        password: string;
        transactionId: string;
        paymentMethod?: PaymentMethod;
      }
): Promise<{
  payment: RegistrationPaymentView;
  paymentInstructions: PaymentInstructions | null;
  paymentOptions: Record<PaymentMethod, PaymentInstructions>;
}> {
  return apiClient.requestData("/payments/registration/submit", {
    method: "POST",
    body: {
      ...input,
      transactionId: input.transactionId.trim().toUpperCase(),
    },
    skipAuthRefresh: true,
  });
}

export async function adminListRegistrationPayments(params?: {
  status?: RegistrationPaymentStatus | "ALL";
  limit?: number;
}): Promise<AdminRegistrationPaymentView[]> {
  const qs = new URLSearchParams();
  if (params?.status && params.status !== "ALL") {
    qs.set("status", params.status);
  }
  if (params?.limit) {
    qs.set("limit", String(params.limit));
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const data = await apiClient.requestData<{
    payments: AdminRegistrationPaymentView[];
  }>(`/payments/admin/registration${suffix}`);
  return data.payments;
}
