import { prisma } from "../config/database.js";
import { env } from "../config/env.js";
import { Prisma, type User } from "../generated/prisma/client.js";
import type { AuthSessionResult, PublicUser } from "../types/auth.types.js";
import { AppError } from "../utils/app-error.js";
import { generateSecureToken, hashPassword, hashToken, verifyPassword } from "../utils/crypto.js";
import { signAccessToken } from "../utils/jwt.js";
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "../validators/auth.validator.js";
import { emailService } from "./email.service.js";
import {
  initiatePaidRegistration,
  type RegistrationInitiationResult,
} from "./registration-payment.service.js";

// Valid bcrypt hash used for constant-time password check when an account does not exist
const DUMMY_PASSWORD_HASH = "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export function toPublicUser(
  user: Pick<
    User,
    | "id"
    | "email"
    | "firstName"
    | "lastName"
    | "gender"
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
    gender: user.gender ?? null,
    profilePicture: user.profilePicture,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
  };
}

function getRefreshExpirationDate(): Date {
  return new Date(Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
}

function getVerificationExpirationDate(): Date {
  return new Date(Date.now() + env.EMAIL_VERIFICATION_EXPIRES_HOURS * 60 * 60 * 1000);
}

function getPasswordResetExpirationDate(): Date {
  return new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60 * 1000);
}

export async function registerUser(
  input: RegisterInput,
): Promise<{ user: PublicUser; registrationStatus: "ACTIVE" } | RegistrationInitiationResult> {
  if (env.REQUIRE_REGISTRATION_PAYMENT) {
    return initiatePaidRegistration(input);
  }

  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError("An account with this email already exists", 409);
  }

  const passwordHash = await hashPassword(input.password);
  const rawVerificationToken = generateSecureToken(32);
  const tokenHash = hashToken(rawVerificationToken);
  const expiresAt = getVerificationExpirationDate();

  let createdUser: User;

  try {
    createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
          gender: input.gender,
          isEmailVerified: false,
          isActive: true,
          registrationPaymentStatus: "NOT_REQUIRED",
        },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      return user;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError("An account with this email already exists", 409);
    }
    throw error;
  }

  await emailService.sendVerificationEmail({
    to: createdUser.email,
    firstName: createdUser.firstName,
    token: rawVerificationToken,
    expiresInHours: env.EMAIL_VERIFICATION_EXPIRES_HOURS,
  });

  return {
    user: toPublicUser(createdUser),
    registrationStatus: "ACTIVE",
  };
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  const passwordMatches = await verifyPassword(
    input.password,
    user ? user.passwordHash : DUMMY_PASSWORD_HASH,
  );

  if (!user || !passwordMatches) {
    throw new AppError("Invalid email or password", 401);
  }

  if (
    env.REQUIRE_REGISTRATION_PAYMENT &&
    user.registrationPaymentStatus === "PENDING"
  ) {
    throw new AppError(
      "Please complete the 30 ETB registration payment before logging in",
      403,
    );
  }

  if (!user.isActive) {
    throw new AppError("Your account has been deactivated", 403);
  }

  if (env.REQUIRE_EMAIL_VERIFICATION && !user.isEmailVerified) {
    throw new AppError("Please verify your email address before logging in", 403);
  }

  const accessToken = signAccessToken(user.id, user.role);
  const rawRefreshToken = generateSecureToken(48);
  const refreshTokenHash = hashToken(rawRefreshToken);
  const refreshTokenExpiresAt = getRefreshExpirationDate();

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: refreshTokenHash,
      expiresAt: refreshTokenExpiresAt,
    },
  });

  return {
    user: toPublicUser(user),
    accessToken,
    refreshToken: rawRefreshToken,
    refreshTokenExpiresAt,
  };
}

export async function refreshUserSession(rawRefreshToken?: string): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw new AppError("Refresh token is required", 401);
  }

  const incomingHash = hashToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: incomingHash },
    include: { user: true },
  });

  if (!existing) {
    throw new AppError("Invalid refresh token", 401);
  }

  if (existing.revokedAt !== null) {
    // Reuse of a rotated/revoked refresh token indicates potential token theft:
    // revoke every active session for this user.
    await prisma.refreshToken.updateMany({
      where: { userId: existing.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError("Refresh token has already been used or revoked", 401);
  }

  if (existing.expiresAt <= new Date()) {
    throw new AppError("Refresh token has expired", 401);
  }

  if (
    env.REQUIRE_REGISTRATION_PAYMENT &&
    existing.user.registrationPaymentStatus === "PENDING"
  ) {
    throw new AppError(
      "Please complete the 30 ETB registration payment before accessing your account",
      403,
    );
  }

  if (!existing.user.isActive) {
    throw new AppError("Your account has been deactivated", 403);
  }

  const nextRawRefreshToken = generateSecureToken(48);
  const nextRefreshTokenHash = hashToken(nextRawRefreshToken);
  const nextExpiresAt = getRefreshExpirationDate();
  const now = new Date();

  const rotationResult = await prisma.$transaction(async (tx) => {
    const updated = await tx.refreshToken.updateMany({
      where: {
        id: existing.id,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    if (updated.count !== 1) {
      return { rotated: false as const };
    }

    await tx.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: nextRefreshTokenHash,
        expiresAt: nextExpiresAt,
      },
    });

    return { rotated: true as const };
  });

  if (!rotationResult.rotated) {
    await prisma.refreshToken.updateMany({
      where: { userId: existing.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError("Refresh token has already been used or revoked", 401);
  }

  const accessToken = signAccessToken(existing.user.id, existing.user.role);

  return {
    user: toPublicUser(existing.user),
    accessToken,
    refreshToken: nextRawRefreshToken,
    refreshTokenExpiresAt: nextExpiresAt,
  };
}

export async function logoutSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashToken(rawRefreshToken);

  await prisma.refreshToken.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function logoutAllSessions(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function verifyEmailToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record) {
    throw new AppError("Invalid verification token", 400);
  }

  if (record.usedAt !== null) {
    throw new AppError("Verification token has already been used", 400);
  }

  if (record.expiresAt <= new Date()) {
    throw new AppError("Verification token has expired", 400);
  }

  if (
    env.REQUIRE_REGISTRATION_PAYMENT &&
    record.user.registrationPaymentStatus === "PENDING"
  ) {
    throw new AppError(
      "Please complete registration payment before verifying your email",
      403,
    );
  }

  if (!record.user.isActive) {
    throw new AppError("Account is unavailable", 403);
  }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.emailVerificationToken.updateMany({
      where: {
        id: record.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    if (consumed.count !== 1) {
      throw new AppError("Verification token has already been used", 400);
    }

    await tx.user.update({
      where: { id: record.userId },
      data: { isEmailVerified: true },
    });

    // Invalidate any remaining unused verification tokens for this user
    await tx.emailVerificationToken.updateMany({
      where: {
        userId: record.userId,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });
  });
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      firstName: true,
      isActive: true,
      isEmailVerified: true,
      registrationPaymentStatus: true,
    },
  });

  if (
    !user ||
    !user.isActive ||
    (env.REQUIRE_REGISTRATION_PAYMENT &&
      user.registrationPaymentStatus === "PENDING") ||
    user.isEmailVerified
  ) {
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = getVerificationExpirationDate();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.emailVerificationToken.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    await tx.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });
  });

  await emailService.sendVerificationEmail({
    to: user.email,
    firstName: user.firstName,
    token: rawToken,
    expiresInHours: env.EMAIL_VERIFICATION_EXPIRES_HOURS,
  });
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      firstName: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    return;
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = getPasswordResetExpirationDate();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: {
        userId: user.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    await tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });
  });

  await emailService.sendPasswordResetEmail({
    to: user.email,
    firstName: user.firstName,
    token: rawToken,
    expiresInMinutes: env.PASSWORD_RESET_EXPIRES_MINUTES,
  });
}

export async function resetUserPassword(input: ResetPasswordInput): Promise<void> {
  const tokenHash = hashToken(input.token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record) {
    throw new AppError("Invalid password reset token", 400);
  }

  if (record.usedAt !== null) {
    throw new AppError("Password reset token has already been used", 400);
  }

  if (record.expiresAt <= new Date()) {
    throw new AppError("Password reset token has expired", 400);
  }

  if (
    env.REQUIRE_REGISTRATION_PAYMENT &&
    record.user.registrationPaymentStatus === "PENDING"
  ) {
    throw new AppError(
      "Please complete registration payment before verifying your email",
      403,
    );
  }

  if (!record.user.isActive) {
    throw new AppError("Account is unavailable", 403);
  }

  const newPasswordHash = await hashPassword(input.password);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.updateMany({
      where: {
        id: record.id,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    if (consumed.count !== 1) {
      throw new AppError("Password reset token has already been used", 400);
    }

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash: newPasswordHash },
    });

    // Invalidate all remaining unused reset tokens for this user
    await tx.passwordResetToken.updateMany({
      where: {
        userId: record.userId,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });

    // Revoke every active refresh token so existing sessions cannot continue
    await tx.refreshToken.updateMany({
      where: {
        userId: record.userId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });
}
