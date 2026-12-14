import type { NextFunction, Request, Response } from "express";
import { preferenceService } from "../services/preference.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import {
  groupPreferenceParamsSchema,
  updatePreferenceSchema,
  upsertPreferenceSchema,
} from "../validators/preference.validator.js";

function requireActorId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
}

export async function getMyPreferencesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const preference = await preferenceService.getMyPreferences(userId);
    sendSuccess(res, 200, "Gift preferences retrieved", { preference });
  } catch (err) {
    next(err);
  }
}

export async function createMyPreferencesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const input = upsertPreferenceSchema.parse(req.body);
    const preference = await preferenceService.createMyPreferences(
      userId,
      input,
    );
    sendSuccess(res, 201, "Gift preferences created", { preference });
  } catch (err) {
    next(err);
  }
}

export async function updateMyPreferencesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const input = updatePreferenceSchema.parse(req.body);
    const preference = await preferenceService.updateMyPreferences(
      userId,
      input,
    );
    sendSuccess(res, 200, "Gift preferences saved", { preference });
  } catch (err) {
    next(err);
  }
}

export async function getRecipientPreferencesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId } = groupPreferenceParamsSchema.parse(req.params);
    const result =
      await preferenceService.getRecipientPreferencesForSecretSanta(
        userId,
        groupId,
      );
    sendSuccess(res, 200, "Recipient gift preferences retrieved", result);
  } catch (err) {
    next(err);
  }
}
