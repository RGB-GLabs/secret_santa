import type { NextFunction, Request, Response } from "express";
import { paymentService } from "../services/payment.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import {
  createPaymentRecordSchema,
  groupIdParamsSchema,
  listPaymentsQuerySchema,
  paymentParamsSchema,
  rejectPaymentSchema,
  submitPaymentSchema,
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
