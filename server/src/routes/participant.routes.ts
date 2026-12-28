import { Router } from "express";
import { participantController } from "../controllers/participant.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

// Mounted at /api/v1/groups — routes include :groupId prefix.

const participantRouter = Router();

// All participant routes require a valid access token
participantRouter.use(authenticate);

// POST   /api/v1/groups/:groupId/participants
participantRouter.post("/:groupId/participants", participantController.createParticipant);

// GET    /api/v1/groups/:groupId/participants
participantRouter.get("/:groupId/participants", participantController.listParticipants);

// PATCH  /api/v1/groups/:groupId/participants/:participantId
participantRouter.patch(
  "/:groupId/participants/:participantId",
  participantController.updateParticipant,
);

// DELETE /api/v1/groups/:groupId/participants/:participantId
participantRouter.delete(
  "/:groupId/participants/:participantId",
  participantController.removeParticipant,
);

export default participantRouter;
