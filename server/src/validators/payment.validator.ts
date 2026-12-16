import { z } from "zod";
import { env } from "../config/env.js";

export const paymentStatusEnum = z.enum([
  "UNPAID",
  "PENDING_VERIFICATION",
  "VERIFIED",
  "REJECTED",
]);

export const registrationPaymentStatusEnum = z.enum([
  "PENDING",
  "PENDING_VERIFICATION",
  "PAID",
  "REJECTED",
]);

export const ALLOWED_RECEIPT_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
] as const;

export const telebirrTransactionIdSchema = z
  .string({ error: "Telebirr transaction ID is required" })
  .trim()
  .min(5, "Telebirr transaction ID must be at least 5 characters")
  .max(64, "Telebirr transaction ID must not exceed 64 characters")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
    "Telebirr transaction ID may only contain letters, numbers, hyphens, and underscores",
  )
  .transform((v) => v.toUpperCase());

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
  provider: z.string().trim().min(1).default("telebirr"),
});

export const submitPaymentSchema = z.object({
  transactionReference: telebirrTransactionIdSchema,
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

export const registrationStatusTokenSchema = z
  .string({ error: "Registration payment status token is required" })
  .trim()
  .min(16, "Invalid registration payment token")
  .max(512, "Invalid registration payment token");

const credentialsSchema = {
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .email("Please provide a valid email address")
    .max(255),
  password: z
    .string({ error: "Password is required" })
    .min(1, "Password is required")
    .max(128),
};

export const resumeRegistrationPaymentSchema = z.union([
  z
    .object({
      statusToken: registrationStatusTokenSchema,
    })
    .strict(),
  z.object(credentialsSchema).strict(),
]);

export const submitRegistrationTransactionSchema = z.union([
  z
    .object({
      statusToken: registrationStatusTokenSchema,
      transactionId: telebirrTransactionIdSchema,
    })
    .strict(),
  z
    .object({
      ...credentialsSchema,
      transactionId: telebirrTransactionIdSchema,
    })
    .strict(),
  z
    .object({
      transactionId: telebirrTransactionIdSchema,
    })
    .strict(),
]);

export const registrationPaymentIdParamsSchema = z.object({
  paymentId: z.string().uuid("Invalid registration payment ID format"),
});

export const adminListRegistrationPaymentsQuerySchema = z.object({
  status: registrationPaymentStatusEnum.optional(),
  from: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), {
      message: "Invalid 'from' date filter",
    })
    .optional(),
  to: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), {
      message: "Invalid 'to' date filter",
    })
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const adminApproveRegistrationPaymentSchema = z
  .object({
    verificationNotes: z.string().trim().max(500).optional(),
  })
  .strict()
  .default({});

export const adminRejectRegistrationPaymentSchema = z
  .object({
    reason: z
      .string({ error: "Rejection reason is required" })
      .trim()
      .min(3, "Rejection reason must be at least 3 characters")
      .max(500),
    verificationNotes: z.string().trim().max(500).optional(),
  })
  .strict();

export type PaymentVerificationStatus = z.infer<typeof paymentStatusEnum>;
export type RegistrationPaymentStatusValue = z.infer<
  typeof registrationPaymentStatusEnum
>;
export type CreatePaymentRecordInput = z.infer<typeof createPaymentRecordSchema>;
export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>;
export type RejectPaymentInput = z.infer<typeof rejectPaymentSchema>;
export type ResumeRegistrationPaymentInput = z.infer<
  typeof resumeRegistrationPaymentSchema
>;
export type SubmitRegistrationTransactionInput = z.infer<
  typeof submitRegistrationTransactionSchema
>;
export type AdminListRegistrationPaymentsQuery = z.infer<
  typeof adminListRegistrationPaymentsQuerySchema
>;
export type AdminApproveRegistrationPaymentInput = z.infer<
  typeof adminApproveRegistrationPaymentSchema
>;
export type AdminRejectRegistrationPaymentInput = z.infer<
  typeof adminRejectRegistrationPaymentSchema
>;
