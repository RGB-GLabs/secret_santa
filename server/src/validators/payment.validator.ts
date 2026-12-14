import { z } from "zod";
import { env } from "../config/env.js";

export const paymentStatusEnum = z.enum([
  "UNPAID",
  "PENDING_VERIFICATION",
  "VERIFIED",
  "REJECTED",
]);

export const ALLOWED_RECEIPT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
] as const;

export const groupIdParamsSchema = z.object({
  groupId: z.string().trim().min(1, "groupId is required"),
});

export const paymentParamsSchema = z.object({
  groupId: z.string().trim().min(1, "groupId is required"),
  paymentId: z.string().trim().min(1, "paymentId is required"),
});

export const createPaymentRecordSchema = z.object({
  participantId: z.string().trim().min(1, "participantId is required"),
  userId: z.string().trim().min(1).nullable().optional(),
  amount: z.coerce.number().int().positive("Amount must be greater than 0"),
  currency: z.string().trim().min(3).max(5).default("ETB"),
  provider: z.string().trim().min(1).default(env.PAYMENT_PROVIDER),
});

export const submitPaymentSchema = z.object({
  transactionReference: z
    .string()
    .trim()
    .min(3, "Transaction reference must be at least 3 characters")
    .max(120),
  receiptUrl: z.string().trim().min(1).max(2_000_000).nullable().optional(),
  receiptFileName: z.string().trim().min(1).max(255).nullable().optional(),
  receiptMimeType: z
    .enum(ALLOWED_RECEIPT_MIME_TYPES, {
      error: "Receipt must be PNG, JPEG, WebP, or PDF",
    })
    .nullable()
    .optional(),
  receiptSizeBytes: z.coerce
    .number()
    .int()
    .positive()
    .max(
      env.MAX_RECEIPT_SIZE_BYTES,
      `Receipt exceeds maximum size of ${env.MAX_RECEIPT_SIZE_BYTES} bytes`,
    )
    .nullable()
    .optional(),
});

export const rejectPaymentSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Rejection reason must be at least 3 characters")
    .max(500),
});

export const listPaymentsQuerySchema = z.object({
  status: paymentStatusEnum.optional(),
});

export type PaymentVerificationStatus = z.infer<typeof paymentStatusEnum>;
export type CreatePaymentRecordInput = z.infer<typeof createPaymentRecordSchema>;
export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>;
export type RejectPaymentInput = z.infer<typeof rejectPaymentSchema>;
