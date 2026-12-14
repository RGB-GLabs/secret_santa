import { create } from "zustand";
import type { AnonymousChatThread } from "@/types";
import * as chatService from "@/services/mock/chatService";
import * as notificationService from "@/services/mock/notificationService";
import { useAuthStore } from "@/stores/authStore";
import { useNotificationStore } from "@/stores/notificationStore";

interface ChatState {
  threads: AnonymousChatThread[];
  typingThreadId: string | null;
  loading: boolean;
  refresh: (groupId?: string) => void;
  sendMessage: (threadId: string, body: string, groupId?: string) => void;
  markThreadRead: (threadId: string, groupId?: string) => void;
}

export const useChatStore = create<ChatState>((set) => {
  const loadThreads = (groupId?: string) => {
    const user = useAuthStore.getState().user;
    set({
      threads: user ? chatService.getChatThreadsForUser(user, groupId) : [],
      loading: false,
    });
  };

  return {
    threads: [],
    typingThreadId: null,
    loading: false,

    refresh: (groupId) => {
      loadThreads(groupId);
    },

    sendMessage: (threadId, body, groupId) => {
      const user = useAuthStore.getState().user;
      if (!user) throw new Error("You must be signed in.");

      chatService.sendMessage(user, threadId, body);
      loadThreads(groupId);

      // Simulate typing & reply from the other anonymous participant.
      set({ typingThreadId: threadId });
      window.setTimeout(() => {
        const reply = chatService.appendSimulatedReply(user, threadId, body);
        set({ typingThreadId: null });
        loadThreads(groupId);

        if (reply) {
          notificationService.createNotification({
            userId: user.id,
            groupId: reply.groupId,
            type: "new_message",
            title:
              reply.senderRole === "giver"
                ? "New message from Your Secret Santa"
                : "New reply from your recipient",
            message: reply.body,
            actionUrl: `/groups/${reply.groupId}/chat`,
          });
          useNotificationStore.getState().refresh();
        }
      }, 900);
    },

    markThreadRead: (threadId, groupId) => {
      const user = useAuthStore.getState().user;
      if (!user) return;
      chatService.markThreadRead(user, threadId);
      loadThreads(groupId);
    },
  };
});

export function selectUnreadChatCount(state: ChatState): number {
  return state.threads.reduce((sum, t) => sum + t.unreadCount, 0);
}
