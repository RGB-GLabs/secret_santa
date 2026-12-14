import { create } from "zustand";
import type { CreateNotificationInput, NotificationItem } from "@/types";
import * as notificationService from "@/services/mock/notificationService";
import { useAuthStore } from "@/stores/authStore";

interface NotificationState {
  notifications: NotificationItem[];
  loading: boolean;
  initialize: () => void;
  refresh: () => void;
  notify: (input: CreateNotificationInput) => NotificationItem;
  markRead: (notificationId: string) => void;
  markAllRead: () => void;
  remove: (notificationId: string) => void;
}

export const useNotificationStore = create<NotificationState>((set) => {
  const sync = () => {
    const user = useAuthStore.getState().user;
    set({
      notifications: user
        ? notificationService.getNotificationsForUser(user.id)
        : [],
    });
  };

  return {
    notifications: [],
    loading: false,

    initialize: () => {
      set({ loading: true });
      sync();
      set({ loading: false });
    },

    refresh: sync,

    notify: (input) => {
      const created = notificationService.createNotification(input);
      sync();
      return created;
    },

    markRead: (notificationId) => {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const notifications = notificationService.markNotificationRead(
        user.id,
        notificationId
      );
      set({ notifications });
    },

    markAllRead: () => {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const notifications = notificationService.markAllNotificationsRead(user.id);
      set({ notifications });
    },

    remove: (notificationId) => {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const notifications = notificationService.deleteNotification(
        user.id,
        notificationId
      );
      set({ notifications });
    },
  };
});

export function selectUnreadNotificationCount(state: NotificationState): number {
  return state.notifications.filter((n) => !n.read).length;
}
