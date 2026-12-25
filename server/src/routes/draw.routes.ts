import { Router } from "express";
import * as assignmentController from "../controllers/assignment.controller.js";
import * as drawController from "../controllers/draw.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.middleware.js";
import {
  executeDrawBodySchema,
  groupIdParamSchema,
  readinessQuerySchema,
} from "../validators/draw.validator.js";

const drawRouter = Router();

drawRouter.use(authenticate);

drawRouter.get("/history", drawController.getHistory);
drawRouter.get("/my-assignments", assignmentController.getMyAssignments);

drawRouter.get(
  "/groups/:groupId/readiness",
  validateParams(groupIdParamSchema),
  validateQuery(readinessQuerySchema),
  drawController.getReadiness,
);
drawRouter.post(
  "/groups/:groupId",
  validateParams(groupIdParamSchema),
  validateBody(executeDrawBodySchema),
  drawController.executeDraw,
);
drawRouter.get("/groups/:groupId", validateParams(groupIdParamSchema), drawController.getGroupDraw);

drawRouter.get(
  "/groups/:groupId/my-assignment",
  validateParams(groupIdParamSchema),
  assignmentController.getMyAssignment,
);
drawRouter.post(
  "/groups/:groupId/my-assignment/reveal",
  validateParams(groupIdParamSchema),
  assignmentController.revealMyAssignment,
);
drawRouter.get(
  "/groups/:groupId/assignments",
  validateParams(groupIdParamSchema),
  assignmentController.getOrganizerAssignments,
);

export default drawRouter;
