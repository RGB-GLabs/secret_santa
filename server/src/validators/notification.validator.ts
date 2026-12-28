import { z } from "zod";

export const notificationTypeEnum = z.enum([
  "GROUP_INVITATION",
  "GROUP_JOINED",
  "DEADLINE_APPROACHING",
  "DRAW_COMPLETE",
  "ASSIGNMENT_READY",
  "NEW_MESSAGE",
  "PAYMENT_SUBMITTED",
  "PAYMENT_VERIFIED",
  "PAYMENT_REJECTED",
  "EXCHANGE_APPROACHING",
]);

export const listNotificationsQuerySchema = z.object({
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  type: notificationTypeEnum.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const notificationIdParamsSchema = z.object({
  notificationId: z.string().trim().min(1, "notificationId is required"),
});

export type NotificationType = z.infer<typeof notificationTypeEnum>;
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
