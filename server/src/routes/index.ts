import { Router } from "express";
import { sendSuccess } from "../utils/api-response.js";
import authRouter from "./auth.routes.js";
import drawRouter from "./draw.routes.js";
import groupRouter from "./group.routes.js";
import docsRouter from "../docs/swagger.js";
import chatRouter from "./chat.routes.js";
import healthRouter from "./health.routes.js";
import importRouter from "./import.routes.js";
import invitationRouter from "./invitation.routes.js";
import participantRouter from "./participant.routes.js";
import userRouter from "./user.routes.js";
import notificationRouter from "./notification.routes.js";
import paymentRouter from "./payment.routes.js";
import preferenceRouter from "./preference.routes.js";

const apiRouter = Router();

// --- Core & Health ---
apiRouter.get("/", (_req, res) => {
  sendSuccess(res, 200, "Secret Santa API v1", {
    version: "v1",
    health: "/api/v1/health",
    docs: "/api/v1/docs",
  });
});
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

// Mahi routes

// Meazi routes

// Keri routes
apiRouter.use("/preferences", preferenceRouter);
apiRouter.use("/chat", chatRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/", docsRouter);

export default apiRouter;
