import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/app-error.js";
import { groupService } from "../services/group.service.js";
import { createGroupSchema, updateGroupSchema } from "../validators/group.validator.js";
import { sendSuccess } from "../utils/api-response.js";

export function getUserId(req: Request): string {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
}

export const groupController = {
  async createGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const body = createGroupSchema.parse(req.body);
      const group = await groupService.createGroup(userId, body);
      sendSuccess(res, 201, "Group created successfully", group);
    } catch (err) {
      next(err);
    }
  },

  async listMyGroups(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groups = await groupService.listMyGroups(userId);
      sendSuccess(res, 200, "Groups retrieved successfully", { groups });
    } catch (err) {
      next(err);
    }
  },

  async getGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const group = await groupService.getGroup(groupId, userId);
      sendSuccess(res, 200, "Group retrieved successfully", group);
    } catch (err) {
      next(err);
    }
  },

  async updateGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const body = updateGroupSchema.parse(req.body);
      const group = await groupService.updateGroup(groupId, userId, body);
      sendSuccess(res, 200, "Group updated successfully", group);
    } catch (err) {
      next(err);
    }
  },

  async deleteGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      await groupService.deleteGroup(groupId, userId);
      sendSuccess(res, 200, "Group archived successfully", null);
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const body = updateGroupSchema.parse(req.body);
      const group = await groupService.updateSettings(groupId, userId, body);
      sendSuccess(res, 200, "Group settings updated successfully", group);
    } catch (err) {
      next(err);
    }
  },
};
