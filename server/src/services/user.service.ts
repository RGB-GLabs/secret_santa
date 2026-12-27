import { prisma } from "../config/database.js";
import type { PublicUser } from "../types/auth.types.js";
import { AppError } from "../utils/app-error.js";
import { hashPassword, verifyPassword } from "../utils/crypto.js";
import type { ChangePasswordInput, UpdateProfileInput } from "../validators/user.validator.js";
import { toPublicUser } from "./auth.service.js";
import { uploadAvatarImage } from "./cloudinary.service.js";

const publicUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  gender: true,
  profilePicture: true,
  role: true,
  isEmailVerified: true,
  createdAt: true,
} as const;

export async function getCurrentUserProfile(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return toPublicUser(user);
}

export async function updateCurrentUserProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<PublicUser> {
  const data: {
    firstName?: string;
    lastName?: string;
    gender?: string;
    profilePicture?: string | null;
  } = {};

  if (input.firstName !== undefined) {
    data.firstName = input.firstName;
  }
  if (input.lastName !== undefined) {
    data.lastName = input.lastName;
  }
  if (input.gender !== undefined) {
    data.gender = input.gender;
  }
  if (input.profilePicture !== undefined) {
    data.profilePicture = input.profilePicture;
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data,
    select: publicUserSelect,
  });

  return toPublicUser(updatedUser);
}

export async function updateCurrentUserAvatar(
  userId: string,
  fileBuffer: Buffer,
): Promise<PublicUser> {
  const { url } = await uploadAvatarImage(fileBuffer, userId);

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { profilePicture: url },
    select: publicUserSelect,
  });

  return toPublicUser(updatedUser);
}

export async function changeCurrentUserPassword(
  userId: string,
  input: ChangePasswordInput,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      passwordHash: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    throw new AppError("User not found", 404);
  }

  const matchesCurrent = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!matchesCurrent) {
    throw new AppError("Current password is incorrect", 401);
  }

  const isSamePassword = await verifyPassword(input.newPassword, user.passwordHash);
  if (isSamePassword) {
    throw new AppError("New password must be different from your current password", 400);
  }

  const newPasswordHash = await hashPassword(input.newPassword);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash },
    });

    await tx.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });
}
