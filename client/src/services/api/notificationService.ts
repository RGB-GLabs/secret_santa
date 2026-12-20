import {
  apiClient,
  getAccessToken,
  USE_MOCK_SERVICES,
} from "@/services/api/apiClient";
import * as mockNotificationService from "@/services/mock/notificationService";
import type {
  CreateNotificationInput,
  NotificationItem,
  NotificationType,
} from "@/types";

export function canUseNotificationBackend(): boolean {
  return !USE_MOCK_SERVICES && Boolean(getAccessToken());
}

interface BackendNotification {
  id: string;
  userId: string;
  groupId: string | null;
  type: string;
  title: string;
  message: string;
  actionUrl: string | null;
  read: boolean;
  emailSent?: boolean;
  createdAt: string;
}

function mapNotificationType(backendType: string): NotificationType {
  switch (backendType.toUpperCase()) {
    case "GROUP_INVITATION":
    case "GROUP_JOINED":
      return "group_joined";
    case "DEADLINE_APPROACHING":
      return "deadline_approaching";
    case "DRAW_COMPLETE":
      return "draw_complete";
    case "ASSIGNMENT_READY":
      return "assignment_ready";
    case "NEW_MESSAGE":
      return "new_message";
    case "PAYMENT_SUBMITTED":
    case "PAYMENT_VERIFIED":
    case "PAYMENT_REJECTED":
      return "payment_verified";
    case "EXCHANGE_APPROACHING":
      return "exchange_approaching";
    default:
      return "group_joined";
  }
}

function toClientNotification(row: BackendNotification): NotificationItem {
  return {
    id: row.id,
    userId: row.userId,
    groupId: row.groupId,
    type: mapNotificationType(row.type),
    title: row.title,
    message: row.message,
    actionUrl: row.actionUrl,
    read: row.read,
    createdAt: row.createdAt,
  };
}

export async function getNotificationsForUser(
  userId: string
): Promise<NotificationItem[]> {
  if (!canUseNotificationBackend()) {
    return mockNotificationService.getNotificationsForUser(userId);
  }

  const data = await apiClient.requestData<{
    notifications: BackendNotification[];
    unreadCount: number;
  }>("/notifications?limit=100");
  return data.notifications.map(toClientNotification);
}

export async function markNotificationRead(
  userId: string,
  notificationId: string
): Promise<NotificationItem> {
  if (!canUseNotificationBackend()) {
    const list = mockNotificationService.markNotificationRead(
      userId,
      notificationId
    );
    const updated = list.find((n) => n.id === notificationId);
    if (!updated) throw new Error("Notification not found");
    return updated;
  }

  const data = await apiClient.requestData<{
    notification: BackendNotification;
  }>(`/notifications/${notificationId}/read`, { method: "PATCH" });
  return toClientNotification(data.notification);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!canUseNotificationBackend()) {
    mockNotificationService.markAllNotificationsRead(userId);
    return;
  }

  await apiClient.requestData<{ markedCount: number }>(
    "/notifications/read-all",
    { method: "PATCH" }
  );
}

export async function deleteNotification(
  userId: string,
  notificationId: string
): Promise<void> {
  if (!canUseNotificationBackend()) {
    mockNotificationService.deleteNotification(userId, notificationId);
    return;
  }

  await apiClient.requestData<{ deleted: boolean }>(
    `/notifications/${notificationId}`,
    { method: "DELETE" }
  );
}

export function createMockNotification(
  input: CreateNotificationInput
): NotificationItem {
  return mockNotificationService.createNotification(input);
}
