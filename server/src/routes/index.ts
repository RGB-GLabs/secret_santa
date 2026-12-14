import { Router } from "express";
import healthRouter from "./health.routes.js";

// --- Meazi routes ---
import groupRouter from "./group.routes.js";
import participantRouter from "./participant.routes.js";
import importRouter from "./import.routes.js";
import invitationRouter from "./invitation.routes.js";

const apiRouter = Router();

// Mahi routes
apiRouter.use("/health", healthRouter);

// Meazi routes
// Groups CRUD — /api/v1/groups
apiRouter.use("/groups", groupRouter);

// Participant management — /api/v1/groups/:groupId/participants
apiRouter.use("/groups", participantRouter);

// Bulk import — /api/v1/groups/:groupId/import/*
apiRouter.use("/groups", importRouter);

// Invitations — /api/v1/groups/:groupId/invitations and /api/v1/invitations/:code
apiRouter.use("/", invitationRouter);

export default apiRouter;
