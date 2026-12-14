import { Router } from "express";
import {
  approvePaymentController,
  createPaymentRecordController,
  getGroupPaymentSummaryController,
  getMyGroupPaymentController,
  getMyPaymentHistoryController,
  listGroupPaymentsController,
  rejectPaymentController,
  submitPaymentController,
} from "../controllers/payment.controller.js";
import { requireKeriAuth } from "../middleware/keri-context.middleware.js";

const paymentRouter = Router();

paymentRouter.use(requireKeriAuth);

paymentRouter.get("/me", getMyPaymentHistoryController);
paymentRouter.get("/groups/:groupId/me", getMyGroupPaymentController);
paymentRouter.get("/groups/:groupId", listGroupPaymentsController);
paymentRouter.post("/groups/:groupId", createPaymentRecordController);
paymentRouter.get("/groups/:groupId/summary", getGroupPaymentSummaryController);
paymentRouter.post(
  "/groups/:groupId/:paymentId/submit",
  submitPaymentController,
);
paymentRouter.post(
  "/groups/:groupId/:paymentId/approve",
  approvePaymentController,
);
paymentRouter.post(
  "/groups/:groupId/:paymentId/reject",
  rejectPaymentController,
);

export default paymentRouter;
