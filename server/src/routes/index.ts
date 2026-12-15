import { Router } from "express";
import authRouter from "./auth.routes.js";
import drawRouter from "./draw.routes.js";
import healthRouter from "./health.routes.js";
import userRouter from "./user.routes.js";

const apiRouter = Router();

// --- Core & Health ---
apiRouter.use("/health", healthRouter);

// --- Phase 2: Authentication & Users (Mahi) ---
apiRouter.use("/auth", authRouter);
apiRouter.use("/users", userRouter);

// --- Phase 3: Groups, Participants & Invitations (Meazi) ---

// --- Phase 4: Draws & Assignments (Mahi) ---
apiRouter.use("/draws", drawRouter);

// --- Phase 5-6: Chat, Preferences, Notifications & Payments (Keri) ---

export default apiRouter;
