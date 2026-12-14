import type { CreateNotificationInput, NotificationItem } from "@/types";
import { generateId, seedIfEmpty, writeCollection } from "./persistence";

const NOTIFICATIONS_KEY = "notifications";

const SEED_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "ntf-001",
    userId: "usr-emma-001",
    groupId: "grp-family-001",
    type: "group_joined",
    title: "Joined Family Gift Exchange 2026",
    message:
      "You are registered for Family Gift Exchange 2026. Check dates and gift budget details.",
    actionUrl: "/groups/grp-family-001",
    read: false,
    createdAt: "2026-12-10T09:30:00.000Z",
  },
  {
    id: "ntf-002",
    userId: "usr-emma-001",
    groupId: "grp-office-002",
    type: "deadline_approaching",
    title: "Registration deadline approaching",
    message:
      "Office Secret Santa 2026 closes registration soon. Accept your invitation before Dec 15.",
    actionUrl: "/invitations",
    read: false,
    createdAt: "2026-12-12T14:00:00.000Z",
  },
  {
    id: "ntf-003",
    userId: "usr-emma-001",
    groupId: "grp-friends-003",
    type: "exchange_approaching",
    title: "Friendmas 2025 wrapped up",
    message:
      "All gifts were exchanged in Friendmas 2025. View your group summary anytime.",
    actionUrl: "/groups/grp-friends-003",
    read: true,
    createdAt: "2025-12-25T10:00:00.000Z",
  },
  {
    id: "ntf-004",
    userId: "usr-oliver-002",
    groupId: "grp-family-001",
    type: "deadline_approaching",
    title: "Family Gift Exchange 2026 ready for draw",
    message:
      "Review participant readiness and run the Secret Santa draw when everyone is set.",
    actionUrl: "/groups/grp-family-001/draw",
    read: false,
    createdAt: "2026-12-12T16:15:00.000Z",
  },
  {
    id: "ntf-005",
    userId: "usr-oliver-002",
    groupId: "grp-office-002",
    type: "payment_verified",
    title: "Office Secret Santa payment tracking active",
    message:
      "50 ETB participation fee via Payo is enabled for Office Secret Santa 2026.",
    actionUrl: "/groups/grp-office-002",
    read: true,
    createdAt: "2026-12-08T11:20:00.000Z",
  },
];

function load(): NotificationItem[] {
  return seedIfEmpty(NOTIFICATIONS_KEY, () => SEED_NOTIFICATIONS);
}

function save(items: NotificationItem[]): void {
  writeCollection(NOTIFICATIONS_KEY, items);
}

export function getNotificationsForUser(userId: string): NotificationItem[] {
  return load()
    .filter((n) => n.userId === userId)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export function createNotification(
  input: CreateNotificationInput
): NotificationItem {
  const items = load();
  const created: NotificationItem = {
    ...input,
    id: generateId("ntf"),
    read: false,
    createdAt: new Date().toISOString(),
  };
  items.unshift(created);
  save(items.slice(0, 200));
  return created;
}

export function markNotificationRead(
  userId: string,
  notificationId: string
): NotificationItem[] {
  const items = load().map((n) =>
    n.id === notificationId && n.userId === userId ? { ...n, read: true } : n
  );
  save(items);
  return getNotificationsForUser(userId);
}

export function markAllNotificationsRead(userId: string): NotificationItem[] {
  const items = load().map((n) =>
    n.userId === userId ? { ...n, read: true } : n
  );
  save(items);
  return getNotificationsForUser(userId);
}

export function deleteNotification(
  userId: string,
  notificationId: string
): NotificationItem[] {
  const items = load().filter(
    (n) => !(n.id === notificationId && n.userId === userId)
  );
  save(items);
  return getNotificationsForUser(userId);
}
