import { Router } from "express";
import {
  adminGetRegistrationPaymentController,
  adminListApprovedRegistrationPaymentsController,
  adminListPendingRegistrationPaymentsController,
  adminListRegistrationPaymentsController,
  adminListRejectedRegistrationPaymentsController,
  adminOverviewController,
  createPaymentRecordController,
  getGroupPaymentSummaryController,
  getMyGroupPaymentController,
  getMyPaymentHistoryController,
  getRegistrationPaymentStatusController,
  listGroupPaymentsController,
  resumeRegistrationPaymentController,
  submitPaymentController,
  submitRegistrationTransactionController,
} from "../controllers/payment.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { registrationPaymentLimiter } from "../middleware/rate-limit.middleware.js";

const paymentRouter = Router();

// Public registration payment status, payment reference submission, and resume (no admin endpoints here)
paymentRouter.get(
  "/registration/status",
  registrationPaymentLimiter,
  getRegistrationPaymentStatusController,
);
paymentRouter.post(
  "/registration/submit",
  registrationPaymentLimiter,
  submitRegistrationTransactionController,
);
paymentRouter.post(
  "/registration/resume",
  registrationPaymentLimiter,
  resumeRegistrationPaymentController,
);

paymentRouter.use(authenticate);

// Admin-only read-only payment monitoring endpoints (verification is handled by Verify.ET)
paymentRouter.get("/admin/overview", authorize("ADMIN"), adminOverviewController);
paymentRouter.get(
  "/admin/registration",
  authorize("ADMIN"),
  adminListRegistrationPaymentsController,
);
paymentRouter.get(
  "/admin/registration/pending",
  authorize("ADMIN"),
  adminListPendingRegistrationPaymentsController,
);
paymentRouter.get(
  "/admin/registration/approved",
  authorize("ADMIN"),
  adminListApprovedRegistrationPaymentsController,
);
paymentRouter.get(
  "/admin/registration/rejected",
  authorize("ADMIN"),
  adminListRejectedRegistrationPaymentsController,
);
paymentRouter.get(
  "/admin/registration/:paymentId",
  authorize("ADMIN"),
  adminGetRegistrationPaymentController,
);
// Group participation payment endpoints
paymentRouter.get("/me", getMyPaymentHistoryController);
paymentRouter.get("/groups/:groupId/me", getMyGroupPaymentController);
paymentRouter.get("/groups/:groupId", listGroupPaymentsController);
paymentRouter.post("/groups/:groupId", createPaymentRecordController);
paymentRouter.get("/groups/:groupId/summary", getGroupPaymentSummaryController);
paymentRouter.post("/groups/:groupId/:paymentId/submit", submitPaymentController);

export default paymentRouter;
