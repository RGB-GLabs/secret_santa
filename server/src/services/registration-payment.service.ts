import { prisma } from "../config/database.js";
import { env } from "../config/env.js";
import { Prisma, type RegistrationPayment, type User } from "../generated/prisma/client.js";
import type { PublicUser } from "../types/auth.types.js";
import { AppError } from "../utils/app-error.js";
import { generateSecureToken, hashPassword, hashToken, verifyPassword } from "../utils/crypto.js";
import { normalizeTelebirrReference } from "../utils/telebirr.js";
import type { RegisterInput } from "../validators/auth.validator.js";
import type {
  AdminListRegistrationPaymentsQuery,
  PaymentMethod,
  ResumeRegistrationPaymentInput,
  SubmitRegistrationTransactionInput,
} from "../validators/payment.validator.js";
import { emailService } from "./email.service.js";
import { verifyEtService } from "./verify-et.service.js";

export interface PaymentInstructions {
  paymentMethod: PaymentMethod;
  amount: number;
  currency: "ETB";
  accountNumber: string;
  accountName: string;
  instructions: string;
}

export interface PublicRegistrationPaymentView {
  id: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string | null;
  status: "PENDING" | "PENDING_VERIFICATION" | "PAID" | "REJECTED";
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationInitiationResult {
  user: PublicUser;
  registrationStatus: "PENDING_PAYMENT";
  payment: PublicRegistrationPaymentView & {
    statusToken: string;
  };
  paymentInstructions: PaymentInstructions;
  paymentOptions: Record<PaymentMethod, PaymentInstructions>;
}

export interface RegistrationStatusLookupResult {
  payment: PublicRegistrationPaymentView;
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
  status: "PENDING" | "PENDING_VERIFICATION" | "PAID" | "REJECTED";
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

function toPublicUserView(
  user: Pick<
    User,
    | "id"
    | "email"
    | "firstName"
    | "lastName"
    | "profilePicture"
    | "role"
    | "isEmailVerified"
    | "createdAt"
  >,
): PublicUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    profilePicture: user.profilePicture,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
  };
}

function toPaymentView(row: RegistrationPayment): PublicRegistrationPaymentView {
  return {
    id: row.id,
    amount: row.amount,
    currency: row.currency,
    paymentMethod: row.paymentMethod,
    transactionId: row.transactionId,
    status: row.status,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    rejectedAt: row.rejectedAt ? row.rejectedAt.toISOString() : null,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function normalizePaymentMethod(_value: string): PaymentMethod {
  return "telebirr";
}

function getPaymentInstructions(_method: PaymentMethod = "telebirr"): PaymentInstructions {
  return {
    paymentMethod: "telebirr",
    amount: env.REGISTRATION_FEE_ETB,
    currency: "ETB",
    accountNumber: env.TELEBIRR_ACCOUNT_NUMBER,
    accountName: env.TELEBIRR_ACCOUNT_NAME,
    instructions: `Send ${env.REGISTRATION_FEE_ETB} ETB via Telebirr to ${env.TELEBIRR_ACCOUNT_NAME} (${env.TELEBIRR_ACCOUNT_NUMBER}), then submit your Telebirr transaction ID. Verify.ET confirms the payment automatically.`,
  };
}

function getPaymentOptions(): Record<PaymentMethod, PaymentInstructions> {
  return {
    telebirr: getPaymentInstructions("telebirr"),
  };
}

function getSettlementAccount(_method: PaymentMethod): string {
  return env.TELEBIRR_ACCOUNT_NUMBER;
}

function getPendingUserCutoffDate(): Date {
  return new Date(Date.now() - env.REGISTRATION_PENDING_USER_TTL_HOURS * 60 * 60 * 1000);
}

function getEmailVerificationExpiryDate(): Date {
  return new Date(Date.now() + env.EMAIL_VERIFICATION_EXPIRES_HOURS * 60 * 60 * 1000);
}

type PaymentWithUsers = RegistrationPayment & {
  user: Pick<
    User,
    | "id"
    | "firstName"
    | "lastName"
    | "email"
    | "isActive"
    | "isEmailVerified"
    | "registrationPaymentStatus"
  >;
  reviewedByAdmin?: Pick<User, "id" | "firstName" | "lastName" | "email"> | null;
};

function toAdminPaymentView(row: PaymentWithUsers): AdminRegistrationPaymentView {
  return {
    id: row.id,
    userId: row.userId,
    amount: row.amount,
    currency: row.currency,
    paymentMethod: row.paymentMethod,
    transactionId: row.transactionId,
    status: row.status,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    rejectedAt: row.rejectedAt ? row.rejectedAt.toISOString() : null,
    reviewedByAdminId: row.reviewedByAdminId,
    rejectionReason: row.rejectionReason,
    verificationNotes: row.verificationNotes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    user: {
      id: row.user.id,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
      email: row.user.email,
      isActive: row.user.isActive,
      isEmailVerified: row.user.isEmailVerified,
      registrationPaymentStatus: row.user.registrationPaymentStatus,
    },
    reviewedByAdmin: row.reviewedByAdmin
      ? {
          id: row.reviewedByAdmin.id,
          firstName: row.reviewedByAdmin.firstName,
          lastName: row.reviewedByAdmin.lastName,
          email: row.reviewedByAdmin.email,
        }
      : null,
  };
}

type RegistrationPaymentWithUser = RegistrationPayment & { user: User };

function buildVerifyEtNote(requestId?: string): string {
  return requestId ? `Verified via Verify.ET (requestId: ${requestId})` : "Verified via Verify.ET";
}

async function fulfillVerifiedRegistrationPayment(
  payment: RegistrationPaymentWithUser,
  options: {
    reviewedByAdminId: string | null;
    verificationNotes: string | null;
  },
): Promise<string | null> {
  const now = new Date();
  let rawVerificationToken: string | null = null;

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.registrationPayment.updateMany({
      where: {
        id: payment.id,
        status: "PENDING_VERIFICATION",
      },
      data: {
        status: "PAID",
        verifiedAt: now,
        reviewedByAdminId: options.reviewedByAdminId,
        verificationNotes: options.verificationNotes,
        rejectedAt: null,
        rejectionReason: null,
      },
    });

    if (claimed.count !== 1) {
      const latest = await tx.registrationPayment.findUnique({
        where: { id: payment.id },
        select: { status: true },
      });
      throw new AppError(
        latest?.status === "PAID"
          ? "This payment has already been approved"
          : `Payment cannot be approved in its current state (${latest?.status ?? "UNKNOWN"})`,
        409,
      );
    }

    const freshUser = await tx.user.findUnique({
      where: { id: payment.userId },
      select: {
        id: true,
        isEmailVerified: true,
        registrationPaymentStatus: true,
      },
    });

    if (!freshUser) {
      throw new AppError("Associated user not found", 404);
    }

    if (freshUser.registrationPaymentStatus === "VERIFIED") {
      throw new AppError("User already has an approved registration payment", 409);
    }

    await tx.user.update({
      where: { id: payment.userId },
      data: {
        isActive: true,
        registrationPaymentStatus: "VERIFIED",
      },
    });

    if (!freshUser.isEmailVerified) {
      const token = generateSecureToken(32);
      const tokenHash = hashToken(token);
      rawVerificationToken = token;

      await tx.emailVerificationToken.updateMany({
        where: { userId: payment.userId, usedAt: null },
        data: { usedAt: now },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: payment.userId,
          tokenHash,
          expiresAt: getEmailVerificationExpiryDate(),
        },
      });
    }
  });

  if (env.NODE_ENV !== "test") {
    const verifier = options.reviewedByAdminId ? `Admin ${options.reviewedByAdminId}` : "Verify.ET";
    console.info(
      `[Audit:RegistrationPayment] ${verifier} APPROVED payment ${payment.id} for user ${payment.userId} (txn=${payment.transactionId}, amount=${payment.amount} ${payment.currency})`,
    );
  }

  if (rawVerificationToken) {
    try {
      await emailService.sendVerificationEmail({
        to: payment.user.email,
        firstName: payment.user.firstName,
        token: rawVerificationToken,
        expiresInHours: env.EMAIL_VERIFICATION_EXPIRES_HOURS,
      });
    } catch {
      if (env.NODE_ENV !== "test") {
        console.error(
          `[RegistrationPayment] Payment ${payment.id} approved and user activated, but verification email delivery failed.`,
        );
      }
    }
  }

  return rawVerificationToken;
}

async function resumeExistingPendingPayment(user: User): Promise<RegistrationInitiationResult> {
  if (user.registrationPaymentStatus === "VERIFIED" || user.isActive) {
    throw new AppError(
      "This account has already completed registration payment. Please log in.",
      409,
    );
  }

  const rawStatusToken = generateSecureToken(32);
  const statusTokenHash = hashToken(rawStatusToken);

  const existing = await prisma.registrationPayment.findFirst({
    where: {
      userId: user.id,
      status: { in: ["PENDING", "PENDING_VERIFICATION", "REJECTED"] },
    },
    orderBy: { createdAt: "desc" },
  });

  let paymentRow: RegistrationPayment;
  if (existing) {
    paymentRow = await prisma.registrationPayment.update({
      where: { id: existing.id },
      data: { statusTokenHash },
    });
  } else {
    paymentRow = await prisma.registrationPayment.create({
      data: {
        userId: user.id,
        statusTokenHash,
        amount: env.REGISTRATION_FEE_ETB,
        currency: "ETB",
        paymentMethod: "telebirr",
        status: "PENDING",
      },
    });
  }

  return {
    user: toPublicUserView(user),
    registrationStatus: "PENDING_PAYMENT",
    payment: {
      ...toPaymentView(paymentRow),
      statusToken: rawStatusToken,
    },
    paymentInstructions: getPaymentInstructions(normalizePaymentMethod(paymentRow.paymentMethod)),
    paymentOptions: getPaymentOptions(),
  };
}

export async function initiatePaidRegistration(
  input: RegisterInput,
): Promise<RegistrationInitiationResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existing) {
    if (existing.registrationPaymentStatus !== "PENDING" || existing.isActive) {
      throw new AppError("An account with this email already exists", 409);
    }

    const passwordMatches = await verifyPassword(input.password, existing.passwordHash);

    if (passwordMatches) {
      return resumeExistingPendingPayment(existing);
    }

    const isStaleAbandoned = existing.createdAt <= getPendingUserCutoffDate();
    if (!isStaleAbandoned) {
      throw new AppError("An account with this email already exists", 409);
    }

    const paidCount = await prisma.registrationPayment.count({
      where: { userId: existing.id, status: "PAID" },
    });
    if (paidCount > 0) {
      throw new AppError("An account with this email already exists", 409);
    }

    // Purge stale unpaid abandoned registration after TTL so the email is not locked permanently.
    await prisma.user.delete({ where: { id: existing.id } });
  }

  const passwordHash = await hashPassword(input.password);
  const rawStatusToken = generateSecureToken(32);
  const statusTokenHash = hashToken(rawStatusToken);

  try {
    const { user, payment } = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
          isEmailVerified: false,
          isActive: false,
          registrationPaymentStatus: "PENDING",
        },
      });

      const createdPayment = await tx.registrationPayment.create({
        data: {
          userId: createdUser.id,
          statusTokenHash,
          amount: env.REGISTRATION_FEE_ETB,
          currency: "ETB",
          paymentMethod: "telebirr",
          status: "PENDING",
        },
      });

      return { user: createdUser, payment: createdPayment };
    });

    return {
      user: toPublicUserView(user),
      registrationStatus: "PENDING_PAYMENT",
      payment: {
        ...toPaymentView(payment),
        statusToken: rawStatusToken,
      },
      paymentInstructions: getPaymentInstructions(normalizePaymentMethod(payment.paymentMethod)),
      paymentOptions: getPaymentOptions(),
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError("An account with this email already exists", 409);
    }
    throw error;
  }
}

export async function getRegistrationPaymentStatusByToken(
  rawStatusToken: string,
): Promise<RegistrationStatusLookupResult> {
  const statusTokenHash = hashToken(rawStatusToken);
  const record = await prisma.registrationPayment.findUnique({
    where: { statusTokenHash },
    include: {
      user: {
        select: {
          id: true,
          isActive: true,
          isEmailVerified: true,
          registrationPaymentStatus: true,
        },
      },
    },
  });

  if (!record) {
    throw new AppError("Registration payment record not found", 404);
  }

  return {
    payment: toPaymentView(record),
    account: {
      registrationPaymentStatus: record.user.registrationPaymentStatus,
      isActive: record.user.isActive,
      isEmailVerified: record.user.isEmailVerified,
    },
    paymentInstructions:
      record.status === "PAID"
        ? null
        : getPaymentInstructions(normalizePaymentMethod(record.paymentMethod)),
    paymentOptions: getPaymentOptions(),
  };
}

export async function resumeRegistrationPayment(
  input: ResumeRegistrationPaymentInput,
): Promise<RegistrationInitiationResult> {
  let user: User;

  if ("statusToken" in input) {
    const statusTokenHash = hashToken(input.statusToken);
    const payment = await prisma.registrationPayment.findUnique({
      where: { statusTokenHash },
      include: { user: true },
    });
    if (!payment) {
      throw new AppError("Registration payment record not found", 404);
    }
    user = payment.user;
  } else {
    const found = await prisma.user.findUnique({
      where: { email: input.email },
    });
    const passwordMatches = found
      ? await verifyPassword(input.password, found.passwordHash)
      : false;
    if (!found || !passwordMatches) {
      throw new AppError("Invalid email or password", 401);
    }
    user = found;
  }

  return resumeExistingPendingPayment(user);
}

export async function submitRegistrationTransactionId(
  input: SubmitRegistrationTransactionInput,
  headerToken?: string,
): Promise<{
  payment: PublicRegistrationPaymentView;
  paymentInstructions: PaymentInstructions | null;
  paymentOptions: Record<PaymentMethod, PaymentInstructions>;
}> {
  let payment: RegistrationPayment & { user: User };

  if ("statusToken" in input || headerToken) {
    const rawToken = "statusToken" in input ? input.statusToken : headerToken!;
    const statusTokenHash = hashToken(rawToken);
    const foundPayment = await prisma.registrationPayment.findUnique({
      where: { statusTokenHash },
      include: { user: true },
    });
    if (!foundPayment) {
      throw new AppError("Registration payment record not found", 404);
    }
    payment = foundPayment;
  } else if ("email" in input && "password" in input) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
    });
    const passwordMatches = user ? await verifyPassword(input.password, user.passwordHash) : false;
    if (!user || !passwordMatches) {
      throw new AppError("Invalid email or password", 401);
    }

    const row = await prisma.registrationPayment.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    if (!row) {
      throw new AppError("Registration payment record not found", 404);
    }
    payment = { ...row, user };
  } else {
    throw new AppError(
      "Provide your status token or registration credentials to submit a transaction ID",
      400,
    );
  }

  if (payment.status === "PAID" || payment.user.registrationPaymentStatus === "VERIFIED") {
    throw new AppError("Approved payments cannot have their transaction ID modified", 409);
  }

  if (payment.amount !== env.REGISTRATION_FEE_ETB || payment.currency !== "ETB") {
    throw new AppError(
      `Payment record does not match expected ${env.REGISTRATION_FEE_ETB} ETB amount`,
      400,
    );
  }

  const normalizedTxnId = normalizeTelebirrReference(input.transactionId);
  const paymentMethod: PaymentMethod = "telebirr";

  const [duplicateRegTxn, duplicateGroupTxn] = await Promise.all([
    prisma.registrationPayment.findUnique({
      where: { transactionId: normalizedTxnId },
      select: { id: true },
    }),
    prisma.payment.findUnique({
      where: { transactionReference: normalizedTxnId },
      select: { id: true },
    }),
  ]);
  if ((duplicateRegTxn && duplicateRegTxn.id !== payment.id) || duplicateGroupTxn) {
    throw new AppError(
      "This Telebirr transaction ID has already been submitted for another payment",
      409,
    );
  }

  const now = new Date();
  let updated: RegistrationPayment;
  try {
    updated = await prisma.registrationPayment.update({
      where: { id: payment.id },
      data: {
        transactionId: normalizedTxnId,
        paymentMethod,
        status: "PENDING_VERIFICATION",
        submittedAt: now,
        rejectedAt: null,
        rejectionReason: null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(
        "This payment reference has already been submitted for another payment",
        409,
      );
    }
    throw error;
  }

  const updatedPayment: RegistrationPaymentWithUser = {
    ...payment,
    ...updated,
  };

  const verification = await verifyEtService.verifyPayment({
    paymentMethod,
    transactionId: normalizedTxnId,
    expectedAmount: env.REGISTRATION_FEE_ETB,
    expectedCurrency: payment.currency,
    settlementAccount: getSettlementAccount(paymentMethod),
    idempotencyKey: `registration-${payment.id}-${paymentMethod}-${normalizedTxnId}`,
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
      if (candidate === normalizedTxnId) continue;
      const [otherReg, otherGroup] = await Promise.all([
        prisma.registrationPayment.findUnique({
          where: { transactionId: candidate },
          select: { id: true },
        }),
        prisma.payment.findUnique({
          where: { transactionReference: candidate },
          select: { id: true },
        }),
      ]);
      if ((otherReg && otherReg.id !== payment.id) || otherGroup) {
        await prisma.registrationPayment.update({
          where: { id: payment.id },
          data: {
            status: "REJECTED",
            rejectedAt: new Date(),
            rejectionReason: "This Telebirr transaction has already been used for another payment",
          },
        });
        throw new AppError(
          "This Telebirr transaction ID has already been submitted for another payment",
          409,
        );
      }
    }

    await fulfillVerifiedRegistrationPayment(updatedPayment, {
      reviewedByAdminId: null,
      verificationNotes: buildVerifyEtNote(verification.requestId),
    });
    const paid = await prisma.registrationPayment.findUnique({
      where: { id: payment.id },
    });
    return {
      payment: toPaymentView(paid ?? updatedPayment),
      paymentInstructions: null,
      paymentOptions: getPaymentOptions(),
    };
  }

  if (verification.status === "rejected") {
    const reason = verification.reason ?? "Verify.ET could not verify this payment";
    const rejected = await prisma.registrationPayment.update({
      where: { id: payment.id },
      data: {
        status: "REJECTED",
        rejectedAt: new Date(),
        rejectionReason: reason,
        verificationNotes: `Verify.ET rejected submission: ${reason}`,
      },
    });
    return {
      payment: toPaymentView(rejected),
      paymentInstructions: getPaymentInstructions(paymentMethod),
      paymentOptions: getPaymentOptions(),
    };
  }

  // Verify.ET is temporarily unavailable (or not configured): keep the
  // submission pending so the user can resubmit and retry verification.
  if (env.NODE_ENV !== "test") {
    console.warn(
      `[RegistrationPayment] Verify.ET unavailable for payment ${payment.id}: ${verification.reason ?? "unknown error"}`,
    );
  }

  return {
    payment: toPaymentView(updatedPayment),
    paymentInstructions: getPaymentInstructions(paymentMethod),
    paymentOptions: getPaymentOptions(),
  };
}

const adminPaymentInclude = {
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      isActive: true,
      isEmailVerified: true,
      registrationPaymentStatus: true,
    },
  },
  reviewedByAdmin: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
    },
  },
} as const;

export async function adminListRegistrationPayments(
  query: AdminListRegistrationPaymentsQuery,
): Promise<AdminRegistrationPaymentView[]> {
  const fromDate = query.from ? new Date(query.from) : undefined;
  const toDate = query.to ? new Date(query.to) : undefined;

  const createdAtFilter: { gte?: Date; lte?: Date } = {};
  if (fromDate) createdAtFilter.gte = fromDate;
  if (toDate) {
    if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
      toDate.setUTCHours(23, 59, 59, 999);
    }
    createdAtFilter.lte = toDate;
  }

  const rows = await prisma.registrationPayment.findMany({
    where: {
      ...(query.status ? { status: query.status } : {}),
      ...(fromDate || toDate ? { createdAt: createdAtFilter } : {}),
    },
    include: adminPaymentInclude,
    orderBy:
      query.status === "PENDING_VERIFICATION" ? { submittedAt: "asc" } : { createdAt: "desc" },
    take: query.limit,
  });

  return rows.map((row) => toAdminPaymentView(row as PaymentWithUsers));
}

export async function adminGetRegistrationPaymentById(
  paymentId: string,
): Promise<AdminRegistrationPaymentView> {
  const row = await prisma.registrationPayment.findUnique({
    where: { id: paymentId },
    include: adminPaymentInclude,
  });
  if (!row) {
    throw new AppError("Registration payment not found", 404);
  }
  return toAdminPaymentView(row as PaymentWithUsers);
}

export interface AdminPlatformOverview {
  telebirrConfig: {
    requireRegistrationPayment: boolean;
    registrationFeeEtb: number;
    accountNumber: string;
    accountName: string;
  };
  users: {
    total: number;
    active: number;
    emailVerified: number;
    pendingPayment: number;
    admins: number;
  };
  registrationPayments: {
    total: number;
    pending: number;
    pendingVerification: number;
    paid: number;
    rejected: number;
    collectedEtb: number;
  };
  groups: {
    total: number;
    active: number;
    completed: number;
    totalParticipants: number;
    completedDraws: number;
  };
  groupPayments: {
    total: number;
    unpaid: number;
    pendingVerification: number;
    verified: number;
    rejected: number;
    collectedEtb: number;
  };
  recentGroups: Array<{
    id: string;
    name: string;
    status: string;
    visibility: string;
    participationFee: number;
    currency: string;
    participantCount: number;
    drawCompleted: boolean;
    createdAt: string;
  }>;
  recentGroupPayments: Array<{
    id: string;
    groupId: string;
    groupName: string;
    participantId: string;
    participantName: string;
    amount: number;
    currency: string;
    provider: string;
    status: string;
    transactionReference: string | null;
    submittedAt: string | null;
    verifiedAt: string | null;
    rejectedAt: string | null;
    rejectionReason: string | null;
    updatedAt: string;
  }>;
}

export async function getAdminPlatformOverview(): Promise<AdminPlatformOverview> {
  const [users, regPayments, groups, participants, draws, groupPayments] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        role: true,
        isActive: true,
        isEmailVerified: true,
        registrationPaymentStatus: true,
      },
    }),
    prisma.registrationPayment.findMany({}),
    prisma.group.findMany({}),
    prisma.participant.findMany({
      select: {
        id: true,
        groupId: true,
        firstName: true,
        lastName: true,
        email: true,
        registrationStatus: true,
      },
    }),
    prisma.draw.findMany({}),
    prisma.payment.findMany({
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const participantMap = new Map(participants.map((p) => [p.id, p]));
  const drawGroupSet = new Set(draws.map((d) => d.groupId));
  const participantCountByGroup = new Map<string, number>();

  for (const p of participants) {
    if (p.registrationStatus === "LEFT") continue;
    participantCountByGroup.set(p.groupId, (participantCountByGroup.get(p.groupId) ?? 0) + 1);
  }

  const regStats = {
    total: regPayments.length,
    pending: regPayments.filter((p) => p.status === "PENDING").length,
    pendingVerification: regPayments.filter((p) => p.status === "PENDING_VERIFICATION").length,
    paid: regPayments.filter((p) => p.status === "PAID").length,
    rejected: regPayments.filter((p) => p.status === "REJECTED").length,
    collectedEtb: regPayments
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + p.amount, 0),
  };

  const grpPayStats = {
    total: groupPayments.length,
    unpaid: groupPayments.filter((p) => p.status === "UNPAID").length,
    pendingVerification: groupPayments.filter((p) => p.status === "PENDING_VERIFICATION").length,
    verified: groupPayments.filter((p) => p.status === "VERIFIED").length,
    rejected: groupPayments.filter((p) => p.status === "REJECTED").length,
    collectedEtb: groupPayments
      .filter((p) => p.status === "VERIFIED")
      .reduce((sum, p) => sum + p.amount, 0),
  };

  const recentGroups = [...groups]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 15)
    .map((g) => ({
      id: g.id,
      name: g.name,
      status: g.status,
      visibility: g.visibility,
      participationFee: g.participationFee ? Number(g.participationFee) : 0,
      currency: g.currency,
      participantCount: participantCountByGroup.get(g.id) ?? 0,
      drawCompleted: drawGroupSet.has(g.id),
      createdAt: g.createdAt.toISOString(),
    }));

  const recentGroupPayments = groupPayments.slice(0, 25).map((p) => {
    const grp = groupMap.get(p.groupId);
    const part = participantMap.get(p.participantId);
    return {
      id: p.id,
      groupId: p.groupId,
      groupName: grp?.name ?? "Group",
      participantId: p.participantId,
      participantName: part ? `${part.firstName} ${part.lastName}`.trim() : "Participant",
      amount: p.amount,
      currency: p.currency,
      provider: p.provider,
      status: p.status,
      transactionReference: p.transactionReference,
      submittedAt: p.submittedAt ? p.submittedAt.toISOString() : null,
      verifiedAt: p.verifiedAt ? p.verifiedAt.toISOString() : null,
      rejectedAt: p.rejectedAt ? p.rejectedAt.toISOString() : null,
      rejectionReason: p.rejectionReason,
      updatedAt: p.updatedAt.toISOString(),
    };
  });

  return {
    telebirrConfig: {
      requireRegistrationPayment: env.REQUIRE_REGISTRATION_PAYMENT,
      registrationFeeEtb: env.REGISTRATION_FEE_ETB,
      accountNumber: env.TELEBIRR_ACCOUNT_NUMBER,
      accountName: env.TELEBIRR_ACCOUNT_NAME,
    },
    users: {
      total: users.length,
      active: users.filter((u) => u.isActive).length,
      emailVerified: users.filter((u) => u.isEmailVerified).length,
      pendingPayment: users.filter((u) => u.registrationPaymentStatus === "PENDING").length,
      admins: users.filter((u) => u.role === "ADMIN").length,
    },
    registrationPayments: regStats,
    groups: {
      total: groups.length,
      active: groups.filter((g) => g.status === "ACTIVE" || g.status === "DRAFT").length,
      completed: groups.filter((g) => g.status === "COMPLETED" || g.status === "ARCHIVED").length,
      totalParticipants: participants.filter((p) => p.registrationStatus !== "LEFT").length,
      completedDraws: draws.length,
    },
    groupPayments: grpPayStats,
    recentGroups,
    recentGroupPayments,
  };
}
