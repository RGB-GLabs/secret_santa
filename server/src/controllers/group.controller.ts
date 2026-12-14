import type { NextFunction, Request, Response } from "express";
import { groupService } from "../services/group.service.js";
import { createGroupSchema, updateGroupSchema } from "../validators/group.validator.js";
import { sendSuccess } from "../utils/api-response.js";

export const groupController = {
  async createGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const body = createGroupSchema.parse(req.body);
      const group = await groupService.createGroup(userId, body);
      sendSuccess(res, 201, "Group created successfully", group);
    } catch (err) {
      next(err);
    }
  },

  async listMyGroups(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const groups = await groupService.listMyGroups(userId);
      sendSuccess(res, 200, "Groups retrieved successfully", { groups });
    } catch (err) {
      next(err);
    }
  },

  async getGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { groupId } = req.params as { groupId: string };
      const group = await groupService.getGroup(groupId, userId);
      sendSuccess(res, 200, "Group retrieved successfully", group);
    } catch (err) {
      next(err);
    }
  },

  async updateGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { groupId } = req.params as { groupId: string };
      const body = updateGroupSchema.parse(req.body);
      const group = await groupService.updateGroup(groupId, userId, body);
      sendSuccess(res, 200, "Group updated successfully", group);
    } catch (err) {
      next(err);
    }
  },

  async deleteGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { groupId } = req.params as { groupId: string };
      await groupService.deleteGroup(groupId, userId);
      sendSuccess(res, 200, "Group archived successfully", null);
    } catch (err) {
      next(err);
    }
  },

  async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { groupId } = req.params as { groupId: string };
      const body = updateGroupSchema.parse(req.body);
      const group = await groupService.updateSettings(groupId, userId, body);
      sendSuccess(res, 200, "Group settings updated successfully", group);
    } catch (err) {
      next(err);
    }
  },
};
