import { create } from "zustand";
import type { CreateNotificationInput, NotificationItem } from "@/types";
import * as notificationApiService from "@/services/api/notificationService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";

interface NotificationState {
  notifications: NotificationItem[];
  loading: boolean;
  initialize: () => Promise<void>;
  refresh: () => Promise<void>;
  notify: (input: CreateNotificationInput) => NotificationItem | null;
  markRead: (notificationId: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (notificationId: string) => Promise<void>;
}

export const useNotificationStore = create<NotificationState>((set, get) => {
  const sync = async () => {
    const user = useAuthStore.getState().user;
    if (!user) {
      set({ notifications: [] });
      return;
    }

    try {
      const notifications =
        await notificationApiService.getNotificationsForUser(user.id);
      set({ notifications });
    } catch {
      // Keep existing list on transient errors.
    }
  };

  return {
    notifications: [],
    loading: false,

    initialize: async () => {
      set({ loading: true });
      await sync();
      set({ loading: false });
    },

    refresh: async () => {
      await sync();
    },

    notify: (input) => {
      // Backend notifications are created server-side by events/hooks.
      if (notificationApiService.canUseNotificationBackend()) {
        void sync();
        return null;
      }
      const created = notificationApiService.createMockNotification(input);
      void sync();
      return created;
    },

    markRead: async (notificationId) => {
      const user = useAuthStore.getState().user;
      if (!user) return;

      const prev = get().notifications;
      set({
        notifications: prev.map((n) =>
          n.id === notificationId ? { ...n, read: true } : n
        ),
      });

      try {
        await notificationApiService.markNotificationRead(
          user.id,
          notificationId
        );
      } catch (err) {
        set({ notifications: prev });
        toast.error(
          "Could not update notification",
          err instanceof Error ? err.message : "Please try again."
        );
      }
    },

    markAllRead: async () => {
      const user = useAuthStore.getState().user;
      if (!user) return;

      const prev = get().notifications;
      set({ notifications: prev.map((n) => ({ ...n, read: true })) });

      try {
        await notificationApiService.markAllNotificationsRead(user.id);
      } catch (err) {
        set({ notifications: prev });
        toast.error(
          "Could not mark all read",
          err instanceof Error ? err.message : "Please try again."
        );
      }
    },

    remove: async (notificationId) => {
      const user = useAuthStore.getState().user;
      if (!user) return;

      const prev = get().notifications;
      set({ notifications: prev.filter((n) => n.id !== notificationId) });

      try {
        await notificationApiService.deleteNotification(
          user.id,
          notificationId
        );
      } catch (err) {
        set({ notifications: prev });
        toast.error(
          "Could not delete notification",
          err instanceof Error ? err.message : "Please try again."
        );
      }
    },
  };
});

export function selectUnreadNotificationCount(state: NotificationState): number {
  return state.notifications.filter((n) => !n.read).length;
}
