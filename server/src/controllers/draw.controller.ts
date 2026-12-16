import type { Request, Response } from "express";
import * as drawService from "../services/draw.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import { type ExecuteDrawBody, readinessQuerySchema } from "../validators/draw.validator.js";

export async function getReadiness(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const groupId = req.params.groupId as string;
  const query = readinessQuerySchema.parse(req.query);
  const readiness = await drawService.getGroupDrawReadiness(req.user.id, groupId, query);

  sendSuccess(res, 200, "Draw readiness evaluated successfully", { readiness });
}

export async function executeDraw(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const groupId = req.params.groupId as string;
  const options = req.body as ExecuteDrawBody;
  const draw = await drawService.executeGroupDraw(req.user.id, groupId, options);

  sendSuccess(res, 201, "Secret Santa draw completed successfully", { draw });
}

export async function getGroupDraw(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const groupId = req.params.groupId as string;
  const draw = await drawService.getDrawForGroup(req.user.id, groupId);

  sendSuccess(res, 200, "Draw status retrieved successfully", { draw });
}

export async function getHistory(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const history = await drawService.getDrawHistoryForUser(req.user.id);

  sendSuccess(res, 200, "Draw history retrieved successfully", { history });
}
