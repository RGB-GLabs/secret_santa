import type { Request, Response } from "express";
import * as userService from "../services/user.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import { clearSessionCookies } from "../utils/cookies.js";
import type { ChangePasswordInput, UpdateProfileInput } from "../validators/user.validator.js";

export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const user = await userService.getCurrentUserProfile(req.user.id);

  sendSuccess(res, 200, "User profile retrieved successfully", { user });
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const user = await userService.updateCurrentUserProfile(
    req.user.id,
    req.body as UpdateProfileInput,
  );

  sendSuccess(res, 200, "User profile updated successfully", { user });
}

export async function uploadAvatar(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  if (!req.file) {
    throw new AppError("Choose an image file to upload as your profile picture.", 400);
  }

  const user = await userService.updateCurrentUserAvatar(req.user.id, req.file.buffer);

  sendSuccess(res, 200, "Profile picture uploaded successfully", { user });
}

export async function changeMyPassword(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  await userService.changeCurrentUserPassword(req.user.id, req.body as ChangePasswordInput);
  clearSessionCookies(res);

  sendSuccess(res, 200, "Password changed successfully. Please log in again.", null);
}
