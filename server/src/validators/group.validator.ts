import { z } from "zod";
import { GroupStatus, GroupVisibility, InvitationStatus } from "../generated/prisma/enums.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

const isoDateString = z.string().datetime({ message: "Must be a valid ISO 8601 date-time string" });

const optionalIsoDate = isoDateString.optional();

export const groupPaymentProviderEnum = z.enum(["telebirr", "cbe"]);

// ── Group validators ──────────────────────────────────────────────────────────

export const createGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be at most 100 characters"),
    description: z
      .string()
      .trim()
      .max(500, "Description must be at most 500 characters")
      .optional(),
    visibility: z.enum([GroupVisibility.PUBLIC, GroupVisibility.PRIVATE]).optional(),
    budget: z.number().positive("Budget must be positive").optional(),
    participationFee: z.number().nonnegative("Participation fee cannot be negative").optional(),
    paymentProvider: groupPaymentProviderEnum.nullable().optional(),
    currency: z
      .string()
      .trim()
      .length(3, "Currency must be a 3-letter code")
      .toUpperCase()
      .optional(),
    registrationDeadline: optionalIsoDate,
    drawDate: optionalIsoDate,
    revealDate: optionalIsoDate,
  })
  .superRefine((data, ctx) => {
    const { registrationDeadline, drawDate, revealDate } = data;
    if (registrationDeadline && drawDate) {
      if (new Date(registrationDeadline) >= new Date(drawDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["registrationDeadline"],
          message: "Registration deadline must be before the draw date",
        });
      }
    }
    if (drawDate && revealDate) {
      if (new Date(drawDate) >= new Date(revealDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["drawDate"],
          message: "Draw date must be before the reveal date",
        });
      }
    }
  });

export const updateGroupSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    status: z
      .enum([
        GroupStatus.DRAFT,
        GroupStatus.ACTIVE,
        GroupStatus.LOCKED,
        GroupStatus.COMPLETED,
        GroupStatus.ARCHIVED,
      ])
      .optional(),
    visibility: z.enum([GroupVisibility.PUBLIC, GroupVisibility.PRIVATE]).optional(),
    budget: z.number().positive().optional(),
    participationFee: z.number().nonnegative().optional(),
    paymentProvider: groupPaymentProviderEnum.nullable().optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    registrationDeadline: optionalIsoDate,
    drawDate: optionalIsoDate,
    revealDate: optionalIsoDate,
  })
  .superRefine((data, ctx) => {
    const { registrationDeadline, drawDate, revealDate } = data;
    if (registrationDeadline && drawDate) {
      if (new Date(registrationDeadline) >= new Date(drawDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["registrationDeadline"],
          message: "Registration deadline must be before the draw date",
        });
      }
    }
    if (drawDate && revealDate) {
      if (new Date(drawDate) >= new Date(revealDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["drawDate"],
          message: "Draw date must be before the reveal date",
        });
      }
    }
  });

// ── Participant validators ────────────────────────────────────────────────────

export const createParticipantSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  phone: z.string().trim().max(30).optional(),
  gender: z.enum(["MALE", "FEMALE", "NON_BINARY", "UNDISCLOSED"], {
    error: "Gender is required. Must be MALE, FEMALE, NON_BINARY or UNDISCLOSED",
  }),
});

export const updateParticipantSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().max(30).optional(),
  gender: z.enum(["MALE", "FEMALE", "NON_BINARY", "UNDISCLOSED"]).optional(),
  registrationStatus: z.enum(["PENDING", "REGISTERED", "CONFIRMED", "WITHDRAWN"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PENDING", "PAID", "REJECTED"]).optional(),
});

export const participantListQuerySchema = z.object({
  search: z.string().trim().optional(),
  registrationStatus: z.enum(["PENDING", "REGISTERED", "CONFIRMED", "WITHDRAWN"]).optional(),
  paymentStatus: z.enum(["UNPAID", "PENDING", "PAID", "REJECTED"]).optional(),
  gender: z.enum(["MALE", "FEMALE", "NON_BINARY", "UNDISCLOSED"]).optional(),
  sortBy: z.enum(["firstName", "lastName", "email", "createdAt"]).optional(),
  order: z.enum(["asc", "desc"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

// ── Import validators ─────────────────────────────────────────────────────────

export const importRowSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  lastName: z.string().trim().min(1, "Last name is required").max(100),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  phone: z.string().trim().max(30).optional(),
  gender: z.string().trim().optional(),
});

// ── Invitation validators ─────────────────────────────────────────────────────

export const createInvitationSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase().optional(),
  expiresInDays: z.number().int().min(1).max(90).optional(),
});

export const invitationStatusSchema = z.object({
  status: z.enum([
    InvitationStatus.PENDING,
    InvitationStatus.ACCEPTED,
    InvitationStatus.DECLINED,
    InvitationStatus.REVOKED,
    InvitationStatus.EXPIRED,
  ]),
});
