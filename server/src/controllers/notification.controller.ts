import type { NextFunction, Request, Response } from "express";
import { notificationService } from "../services/notification.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import {
  listNotificationsQuerySchema,
  notificationIdParamsSchema,
} from "../validators/notification.validator.js";

function requireActorId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
}

export async function listNotificationsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const query = listNotificationsQuerySchema.parse(req.query);
    const data = await notificationService.listNotifications(userId, query);
    sendSuccess(res, 200, "Notifications retrieved", data);
  } catch (err) {
    next(err);
  }
}

export async function getUnreadNotificationCountController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const unreadCount = await notificationService.getUnreadCount(userId);
    sendSuccess(res, 200, "Unread notification count retrieved", {
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationReadController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { notificationId } = notificationIdParamsSchema.parse(req.params);
    const notification = await notificationService.markAsRead(
      userId,
      notificationId,
    );
    sendSuccess(res, 200, "Notification marked as read", { notification });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsReadController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const result = await notificationService.markAllAsRead(userId);
    sendSuccess(res, 200, "All notifications marked as read", result);
  } catch (err) {
    next(err);
  }
}

export async function deleteNotificationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireActorId(req);
    const { notificationId } = notificationIdParamsSchema.parse(req.params);
    await notificationService.deleteNotification(userId, notificationId);
    sendSuccess(res, 200, "Notification deleted", { deleted: true });
  } catch (err) {
    next(err);
  }
}
