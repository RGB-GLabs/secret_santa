import { apiClient } from "@/services/api/apiClient";
import type { PaymentMethod } from "@/types";

// ── 30 ETB Registration Payment (Verify.ET — Telebirr) ──────────────────────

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
