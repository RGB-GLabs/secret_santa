import type { Request, Response } from "express";
import * as assignmentService from "../services/assignment.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";

export async function getMyAssignment(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const groupId = req.params.groupId as string;
  const assignment = await assignmentService.getMyAssignmentForGroup(req.user.id, groupId);

  sendSuccess(res, 200, "Assignment retrieved successfully", { assignment });
}

export async function getMyAssignments(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const assignments = await assignmentService.getMyAssignments(req.user.id);

  sendSuccess(res, 200, "Assignments retrieved successfully", { assignments });
}

export async function revealMyAssignment(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const groupId = req.params.groupId as string;
  const assignment = await assignmentService.revealMyAssignmentForGroup(req.user.id, groupId);

  sendSuccess(res, 200, "Assignment revealed successfully", { assignment });
}

export async function getOrganizerAssignments(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const groupId = req.params.groupId as string;
  const assignments = await assignmentService.getOrganizerAssignmentsForGroup(req.user.id, groupId);

  sendSuccess(res, 200, "Organizer draw pairings retrieved successfully", { assignments });
}
