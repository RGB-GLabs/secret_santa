import { Router } from "express";
import authRouter from "./auth.routes.js";
import drawRouter from "./draw.routes.js";
import groupRouter from "./group.routes.js";
import healthRouter from "./health.routes.js";
import importRouter from "./import.routes.js";
import invitationRouter from "./invitation.routes.js";
import participantRouter from "./participant.routes.js";
import userRouter from "./user.routes.js";

const apiRouter = Router();

// --- Core & Health ---
apiRouter.use("/health", healthRouter);

// --- Phase 2: Authentication & Users (Mahi) ---
apiRouter.use("/auth", authRouter);
apiRouter.use("/users", userRouter);

// --- Phase 3: Groups, Participants, Bulk Imports & Invitations (Meazi) ---
apiRouter.use("/groups", groupRouter);
apiRouter.use("/groups", participantRouter);
apiRouter.use("/groups", importRouter);
apiRouter.use("/", invitationRouter);

// --- Phase 4: Draws & Assignments (Mahi) ---
apiRouter.use("/draws", drawRouter);

// --- Phase 5-6: Chat, Preferences, Notifications & Payments (Keri) ---

export default apiRouter;
