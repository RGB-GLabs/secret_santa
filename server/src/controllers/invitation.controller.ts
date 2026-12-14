import type { NextFunction, Request, Response } from "express";
import { invitationService } from "../services/invitation.service.js";
import { createInvitationSchema } from "../validators/group.validator.js";
import { sendSuccess } from "../utils/api-response.js";

export const invitationController = {
  async createInvitation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { groupId } = req.params as { groupId: string };
      const body = createInvitationSchema.parse(req.body);
      const invitation = await invitationService.createInvitation(groupId, userId, body);
      sendSuccess(res, 201, "Invitation created successfully", invitation);
    } catch (err) {
      next(err);
    }
  },

  async listInvitations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { groupId } = req.params as { groupId: string };
      const invitations = await invitationService.listInvitations(groupId, userId);
      sendSuccess(res, 200, "Invitations retrieved successfully", { invitations });
    } catch (err) {
      next(err);
    }
  },

  async validateInvitation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { code } = req.params as { code: string };
      const invitation = await invitationService.validateInvitation(code);
      sendSuccess(res, 200, "Invitation is valid", invitation);
    } catch (err) {
      next(err);
    }
  },

  async acceptInvitation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { code } = req.params as { code: string };
      const invitation = await invitationService.acceptInvitation(code, userId);
      sendSuccess(res, 200, "Invitation accepted successfully", invitation);
    } catch (err) {
      next(err);
    }
  },

  async declineInvitation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { code } = req.params as { code: string };
      const invitation = await invitationService.declineInvitation(code, userId);
      sendSuccess(res, 200, "Invitation declined", invitation);
    } catch (err) {
      next(err);
    }
  },

  async revokeInvitation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as Request & { userId: string }).userId;
      const { groupId, invitationId } = req.params as { groupId: string; invitationId: string };
      const invitation = await invitationService.revokeInvitation(groupId, invitationId, userId);
      sendSuccess(res, 200, "Invitation revoked successfully", invitation);
    } catch (err) {
      next(err);
    }
  },
};
