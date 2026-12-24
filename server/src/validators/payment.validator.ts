import { z } from "zod";

export const registrationPaymentStatusEnum = z.enum([
  "PENDING",
  "PENDING_VERIFICATION",
  "PAID",
  "REJECTED",
]);

export const paymentMethodEnum = z.enum(["telebirr"]);

export const paymentReferenceSchema = z
  .string({ error: "Payment reference is required" })
  .trim()
  .min(5, "Payment reference must be at least 5 characters")
  .max(255, "Payment reference must not exceed 255 characters")
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/?=&%-]*$/, "Payment reference contains unsupported characters");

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
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(128),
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
      transactionId: paymentReferenceSchema,
      paymentMethod: paymentMethodEnum.optional(),
    })
    .strict(),
  z
    .object({
      ...credentialsSchema,
      transactionId: paymentReferenceSchema,
      paymentMethod: paymentMethodEnum.optional(),
    })
    .strict(),
  z
    .object({
      transactionId: paymentReferenceSchema,
      paymentMethod: paymentMethodEnum.optional(),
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

export type PaymentMethod = z.infer<typeof paymentMethodEnum>;
export type RegistrationPaymentStatusValue = z.infer<typeof registrationPaymentStatusEnum>;
export type ResumeRegistrationPaymentInput = z.infer<typeof resumeRegistrationPaymentSchema>;
export type SubmitRegistrationTransactionInput = z.infer<
  typeof submitRegistrationTransactionSchema
>;
export type AdminListRegistrationPaymentsQuery = z.infer<
  typeof adminListRegistrationPaymentsQuerySchema
>;
