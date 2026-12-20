import { Router } from "express";
import {
  adminApproveRegistrationPaymentController,
  adminGetRegistrationPaymentController,
  adminListApprovedRegistrationPaymentsController,
  adminListPendingRegistrationPaymentsController,
  adminListRegistrationPaymentsController,
  adminListRejectedRegistrationPaymentsController,
  adminOverviewController,
  adminRejectRegistrationPaymentController,
  approvePaymentController,
  createPaymentRecordController,
  getGroupPaymentSummaryController,
  getMyGroupPaymentController,
  getMyPaymentHistoryController,
  getRegistrationPaymentStatusController,
  listGroupPaymentsController,
  rejectPaymentController,
  resumeRegistrationPaymentController,
  submitPaymentController,
  submitRegistrationTransactionController,
} from "../controllers/payment.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { registrationPaymentLimiter } from "../middleware/rate-limit.middleware.js";

const paymentRouter = Router();

// Public registration payment status, Telebirr TXN ID submission, and resume (no admin endpoints here)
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

// Admin-only manual Telebirr registration payment verification & monitoring endpoints
paymentRouter.get(
  "/admin/overview",
  authorize("ADMIN"),
  adminOverviewController,
);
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
paymentRouter.post(
  "/admin/registration/:paymentId/approve",
  authorize("ADMIN"),
  adminApproveRegistrationPaymentController,
);
paymentRouter.post(
  "/admin/registration/:paymentId/reject",
  authorize("ADMIN"),
  adminRejectRegistrationPaymentController,
);

// Group participation payment endpoints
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
