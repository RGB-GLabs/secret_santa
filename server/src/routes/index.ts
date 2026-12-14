import { Router } from "express";
import docsRouter from "../docs/swagger.js";
import chatRouter from "./chat.routes.js";
import healthRouter from "./health.routes.js";
import notificationRouter from "./notification.routes.js";
import paymentRouter from "./payment.routes.js";
import preferenceRouter from "./preference.routes.js";

const apiRouter = Router();

apiRouter.use("/health", healthRouter);

// Mahi routes

// Meazi routes

// Keri routes
apiRouter.use("/preferences", preferenceRouter);
apiRouter.use("/chat", chatRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/", docsRouter);

export default apiRouter;
