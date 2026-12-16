import { Router } from "express";
import {
  deleteNotificationController,
  getUnreadNotificationCountController,
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
} from "../controllers/notification.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const notificationRouter = Router();

notificationRouter.use(authenticate);

notificationRouter.get("/", listNotificationsController);
notificationRouter.get("/unread-count", getUnreadNotificationCountController);
notificationRouter.patch("/read-all", markAllNotificationsReadController);
notificationRouter.patch(
  "/:notificationId/read",
  markNotificationReadController,
);
notificationRouter.delete("/:notificationId", deleteNotificationController);

export default notificationRouter;
