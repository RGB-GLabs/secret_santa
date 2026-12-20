import type { NextFunction, Request, Response } from "express";
import { paymentService } from "../services/payment.service.js";
import {
  adminApproveRegistrationPayment,
  adminGetRegistrationPaymentById,
  adminListRegistrationPayments,
  adminRejectRegistrationPayment,
  getAdminPlatformOverview,
  getRegistrationPaymentStatusByToken,
  resumeRegistrationPayment,
  submitRegistrationTransactionId,
} from "../services/registration-payment.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import {
  adminApproveRegistrationPaymentSchema,
  adminListRegistrationPaymentsQuerySchema,
  adminRejectRegistrationPaymentSchema,
  createPaymentRecordSchema,
  groupIdParamsSchema,
  listPaymentsQuerySchema,
  paymentParamsSchema,
  registrationPaymentIdParamsSchema,
  registrationStatusTokenSchema,
  rejectPaymentSchema,
  resumeRegistrationPaymentSchema,
  submitPaymentSchema,
  submitRegistrationTransactionSchema,
} from "../validators/payment.validator.js";

function requireActorId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
}

export async function getMyPaymentHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const payments = await paymentService.getUserPaymentHistory(userId);
    sendSuccess(res, 200, "Payment history retrieved", { payments });
  } catch (err) {
    next(err);
  }
}

export async function getMyGroupPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId } = groupIdParamsSchema.parse(req.params);
    const payment = await paymentService.getMyPaymentForGroup(userId, groupId);
    sendSuccess(res, 200, "Group payment record retrieved", { payment });
  } catch (err) {
    next(err);
  }
}

export async function createPaymentRecordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId } = groupIdParamsSchema.parse(req.params);
    const input = createPaymentRecordSchema.parse(req.body);
    const payment = await paymentService.createPaymentRecord(
      userId,
      groupId,
      input,
    );
    sendSuccess(res, 201, "Payment record created", { payment });
  } catch (err) {
    next(err);
  }
}

export async function listGroupPaymentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId } = groupIdParamsSchema.parse(req.params);
    const { status } = listPaymentsQuerySchema.parse(req.query);
    const payments = await paymentService.listGroupPayments(
      userId,
      groupId,
      status,
    );
    sendSuccess(res, 200, "Group payments retrieved", { payments });
  } catch (err) {
    next(err);
  }
}

export async function getGroupPaymentSummaryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId } = groupIdParamsSchema.parse(req.params);
    const summary = await paymentService.getGroupPaymentSummary(
      userId,
      groupId,
    );
    sendSuccess(res, 200, "Payment summary retrieved", { summary });
  } catch (err) {
    next(err);
  }
}

export async function submitPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId, paymentId } = paymentParamsSchema.parse(req.params);
    const input = submitPaymentSchema.parse(req.body);
    const payment = await paymentService.submitPayment(
      userId,
      groupId,
      paymentId,
      input,
    );
    sendSuccess(res, 200, "Payment submitted for verification", { payment });
  } catch (err) {
    next(err);
  }
}

export async function approvePaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId, paymentId } = paymentParamsSchema.parse(req.params);
    const payment = await paymentService.approvePayment(
      userId,
      groupId,
      paymentId,
    );
    sendSuccess(res, 200, "Payment verified", { payment });
  } catch (err) {
    next(err);
  }
}

export async function rejectPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { groupId, paymentId } = paymentParamsSchema.parse(req.params);
    const { reason } = rejectPaymentSchema.parse(req.body);
    const payment = await paymentService.rejectPayment(
      userId,
      groupId,
      paymentId,
      reason,
    );
    sendSuccess(res, 200, "Payment rejected", { payment });
  } catch (err) {
    next(err);
  }
}

export async function getRegistrationPaymentStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawHeaderToken = req.get("x-registration-token");
    const rawQueryToken =
      typeof req.query.token === "string" ? req.query.token : undefined;
    const token = registrationStatusTokenSchema.parse(
      rawHeaderToken ?? rawQueryToken,
    );
    const result = await getRegistrationPaymentStatusByToken(token);
    sendSuccess(res, 200, "Registration payment status retrieved", result);
  } catch (err) {
    next(err);
  }
}

export async function resumeRegistrationPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = resumeRegistrationPaymentSchema.parse(req.body);
    const result = await resumeRegistrationPayment(input);
    sendSuccess(res, 200, "Registration payment record retrieved", result);
  } catch (err) {
    next(err);
  }
}

export async function submitRegistrationTransactionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawHeaderToken = req.get("x-registration-token");
    const headerToken = rawHeaderToken
      ? registrationStatusTokenSchema.parse(rawHeaderToken)
      : undefined;
    const input = submitRegistrationTransactionSchema.parse(req.body);
    const result = await submitRegistrationTransactionId(input, headerToken);
    sendSuccess(
      res,
      200,
      "Telebirr transaction ID submitted and pending admin verification",
      result,
    );
  } catch (err) {
    next(err);
  }
}

export async function adminOverviewController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const overview = await getAdminPlatformOverview();
    sendSuccess(res, 200, "Admin platform overview retrieved", { overview });
  } catch (err) {
    next(err);
  }
}

export async function adminListRegistrationPaymentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = adminListRegistrationPaymentsQuerySchema.parse(req.query);
    const payments = await adminListRegistrationPayments(query);
    sendSuccess(res, 200, "Registration payments retrieved", { payments });
  } catch (err) {
    next(err);
  }
}

export async function adminListPendingRegistrationPaymentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = adminListRegistrationPaymentsQuerySchema.parse({
      ...req.query,
      status: "PENDING_VERIFICATION",
    });
    const payments = await adminListRegistrationPayments(query);
    sendSuccess(res, 200, "Pending registration payments retrieved", {
      payments,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminListApprovedRegistrationPaymentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = adminListRegistrationPaymentsQuerySchema.parse({
      ...req.query,
      status: "PAID",
    });
    const payments = await adminListRegistrationPayments(query);
    sendSuccess(res, 200, "Approved registration payments retrieved", {
      payments,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminListRejectedRegistrationPaymentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = adminListRegistrationPaymentsQuerySchema.parse({
      ...req.query,
      status: "REJECTED",
    });
    const payments = await adminListRegistrationPayments(query);
    sendSuccess(res, 200, "Rejected registration payments retrieved", {
      payments,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminGetRegistrationPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { paymentId } = registrationPaymentIdParamsSchema.parse(req.params);
    const payment = await adminGetRegistrationPaymentById(paymentId);
    sendSuccess(res, 200, "Registration payment details retrieved", {
      payment,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminApproveRegistrationPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const adminId = requireActorId(req);
    const { paymentId } = registrationPaymentIdParamsSchema.parse(req.params);
    const { verificationNotes } = adminApproveRegistrationPaymentSchema.parse(
      req.body ?? {},
    );
    const payment = await adminApproveRegistrationPayment(
      adminId,
      paymentId,
      verificationNotes,
    );
    sendSuccess(res, 200, "Registration payment approved and user activated", {
      payment,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminRejectRegistrationPaymentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const adminId = requireActorId(req);
    const { paymentId } = registrationPaymentIdParamsSchema.parse(req.params);
    const { reason, verificationNotes } =
      adminRejectRegistrationPaymentSchema.parse(req.body);
    const payment = await adminRejectRegistrationPayment(
      adminId,
      paymentId,
      reason,
      verificationNotes,
    );
    sendSuccess(res, 200, "Registration payment rejected", { payment });
  } catch (err) {
    next(err);
  }
}
