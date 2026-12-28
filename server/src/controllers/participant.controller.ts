import type { NextFunction, Request, Response } from "express";
import { participantService } from "../services/participant.service.js";
import {
  createParticipantSchema,
  updateParticipantSchema,
  participantListQuerySchema,
} from "../validators/group.validator.js";
import { sendSuccess } from "../utils/api-response.js";
import { getUserId } from "./group.controller.js";

export const participantController = {
  async createParticipant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const body = createParticipantSchema.parse(req.body);
      const participant = await participantService.createParticipant(groupId, userId, body);
      sendSuccess(res, 201, "Participant added successfully", participant);
    } catch (err) {
      next(err);
    }
  },

  async listParticipants(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const query = participantListQuerySchema.parse(req.query);
      const result = await participantService.listParticipants(groupId, userId, query);
      sendSuccess(res, 200, "Participants retrieved successfully", result);
    } catch (err) {
      next(err);
    }
  },

  async updateParticipant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const participantId = String(req.params.participantId);
      const body = updateParticipantSchema.parse(req.body);
      const participant = await participantService.updateParticipant(
        groupId,
        participantId,
        userId,
        body,
      );
      sendSuccess(res, 200, "Participant updated successfully", participant);
    } catch (err) {
      next(err);
    }
  },

  async removeParticipant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = getUserId(req);
      const groupId = String(req.params.groupId);
      const participantId = String(req.params.participantId);
      await participantService.removeParticipant(groupId, participantId, userId);
      sendSuccess(res, 200, "Participant removed successfully", null);
    } catch (err) {
      next(err);
    }
  },
};
