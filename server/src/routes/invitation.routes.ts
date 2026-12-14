import { Router } from "express";
import { invitationController } from "../controllers/invitation.controller.js";
import { invitationRateLimit } from "../middleware/rate-limit.middleware.js";

const invitationRouter = Router();

// --- Group-scoped (admin, protected) ---

// POST   /api/v1/groups/:groupId/invitations
invitationRouter.post("/groups/:groupId/invitations", invitationController.createInvitation);

// GET    /api/v1/groups/:groupId/invitations
invitationRouter.get("/groups/:groupId/invitations", invitationController.listInvitations);

// DELETE /api/v1/groups/:groupId/invitations/:invitationId
invitationRouter.delete("/groups/:groupId/invitations/:invitationId", invitationController.revokeInvitation);

// --- Code-based (public + rate-limited) ---

// GET    /api/v1/invitations/:code  — validate (public)
invitationRouter.get("/invitations/:code", invitationRateLimit, invitationController.validateInvitation);

// POST   /api/v1/invitations/:code/accept  — accept (auth required + rate-limited)
invitationRouter.post("/invitations/:code/accept", invitationRateLimit, invitationController.acceptInvitation);

// POST   /api/v1/invitations/:code/decline — decline (auth required)
invitationRouter.post("/invitations/:code/decline", invitationController.declineInvitation);

export default invitationRouter;
