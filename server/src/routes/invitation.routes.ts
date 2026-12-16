import { Router } from "express";
import { invitationController } from "../controllers/invitation.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { invitationRateLimit } from "../middleware/rate-limit.middleware.js";

const invitationRouter = Router();

// --- Group-scoped (admin, protected) ---

// POST   /api/v1/groups/:groupId/invitations
invitationRouter.post(
  "/groups/:groupId/invitations",
  authenticate,
  invitationController.createInvitation,
);

// GET    /api/v1/groups/:groupId/invitations
invitationRouter.get(
  "/groups/:groupId/invitations",
  authenticate,
  invitationController.listInvitations,
);

// DELETE /api/v1/groups/:groupId/invitations/:invitationId
invitationRouter.delete(
  "/groups/:groupId/invitations/:invitationId",
  authenticate,
  invitationController.revokeInvitation,
);

// --- Code-based ---

// GET    /api/v1/invitations/:code  — validate (public + rate-limited)
invitationRouter.get(
  "/invitations/:code",
  invitationRateLimit,
  invitationController.validateInvitation,
);

// POST   /api/v1/invitations/:code/accept  — accept (auth required + rate-limited)
invitationRouter.post(
  "/invitations/:code/accept",
  authenticate,
  invitationRateLimit,
  invitationController.acceptInvitation,
);

// POST   /api/v1/invitations/:code/decline — decline (auth required)
invitationRouter.post(
  "/invitations/:code/decline",
  authenticate,
  invitationController.declineInvitation,
);

export default invitationRouter;
