export type NotificationType =
  | "group_joined"
  | "deadline_approaching"
  | "draw_complete"
  | "assignment_ready"
  | "new_message"
  | "payment_verified"
  | "exchange_approaching";

export interface NotificationItem {
  id: string;
  userId: string;
  groupId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl: string | null;
  read: boolean;
  createdAt: string;
}

export type CreateNotificationInput = Omit<
  NotificationItem,
  "id" | "read" | "createdAt"
>;
