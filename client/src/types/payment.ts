import type { PaymentProvider } from "./group";

export type PaymentMethod = "telebirr" | "cbe";

export type PaymentVerificationStatus = "unpaid" | "pending_verification" | "verified" | "rejected";

export const PAYMENT_VERIFICATION_LABELS: Record<PaymentVerificationStatus, string> = {
  unpaid: "Unpaid",
  pending_verification: "Pending verification",
  verified: "Verified",
  rejected: "Rejected",
};

export interface PaymentRecord {
  id: string;
  groupId: string;
  participantRowId: string;
  participantId: string;
  participantName: string;
  participantEmail: string | null;
  userId: string | null;
  amount: number;
  currency: "ETB";
  provider: PaymentProvider;
  status: PaymentVerificationStatus;
  transactionReference: string | null;
  receiptImageUrl: string | null;
  receiptFileName: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
}

export interface SubmitPaymentInput {
  transactionReference: string;
  paymentMethod?: PaymentMethod;
  receiptImageUrl: string | null;
  receiptFileName: string | null;
}

export interface PaymentSummary {
  totalParticipants: number;
  expectedAmount: number;
  collectedAmount: number;
  verifiedCount: number;
  pendingCount: number;
  rejectedCount: number;
  unpaidCount: number;
}
