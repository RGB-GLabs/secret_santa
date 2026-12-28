import { create } from "zustand";
import type { AnonymousChatThread, ChatMessage } from "@/types";
import * as chatApiService from "@/services/api/chatService";
import * as mockChatService from "@/services/mock/chatService";
import * as mockNotificationService from "@/services/mock/notificationService";
import {
  connectChatSocket,
  disconnectChatSocket,
  emitJoinConversation,
  emitSocketMarkRead,
  emitSocketSendMessage,
  emitSocketTyping,
  type SocketChatMessageEvent,
  type SocketReadReceiptEvent,
  type SocketTypingEvent,
} from "@/services/api/socketClient";
import { useAuthStore } from "@/stores/authStore";
import { useNotificationStore } from "@/stores/notificationStore";
import { toast } from "@/stores/toastStore";

interface ChatState {
  threads: AnonymousChatThread[];
  typingThreadId: string | null;
  loading: boolean;
  messagesLoadingThreadId: string | null;
  socketConnected: boolean;
  refresh: (groupId?: string) => Promise<void>;
  loadThreadMessages: (threadId: string, groupId?: string) => Promise<void>;
  sendMessage: (threadId: string, body: string, groupId?: string) => Promise<void>;
  markThreadRead: (threadId: string, groupId?: string) => Promise<void>;
  emitTyping: (threadId: string, isTyping: boolean) => void;
  reset: () => void;
}

function appendUniqueMessage(
  messages: ChatMessage[],
  next: ChatMessage
): ChatMessage[] {
  if (messages.some((m) => m.id === next.id)) {
    return messages;
  }
  return [...messages, next];
}

export const useChatStore = create<ChatState>((set, get) => {
  let socketBound = false;
  let typingClearTimer: number | null = null;

  const ensureSocketListeners = () => {
    if (!chatApiService.canUseChatBackend()) return;
    const sock = connectChatSocket();
    if (!sock) return;

    if (socketBound) return;
    socketBound = true;

    sock.on("connect", () => {
      set({ socketConnected: true });
    });

    sock.on("disconnect", () => {
      set({ socketConnected: false });
    });

    sock.on("chat:message", (event: SocketChatMessageEvent) => {
      const currentThreads = get().threads;
      const target = currentThreads.find(
        (t) => t.threadId === event.conversationId
      );

      if (!target) {
        void get().refresh();
        return;
      }

      const mapped = chatApiService.mapBackendMessage(
        event,
        target.groupId,
        target.viewerRole
      );
      const isIncoming = mapped.senderRole !== target.viewerRole;

      set((state) => ({
        typingThreadId:
          state.typingThreadId === event.conversationId
            ? null
            : state.typingThreadId,
        threads: state.threads.map((t) => {
          if (t.threadId !== event.conversationId) return t;
          const hadMessage = t.messages.some((m) => m.id === mapped.id);
          const nextMessages = appendUniqueMessage(t.messages, mapped);
          return {
            ...t,
            unreadCount:
              isIncoming && !hadMessage ? t.unreadCount + 1 : t.unreadCount,
            lastMessage: mapped,
            messages: nextMessages,
          };
        }),
      }));

      if (isIncoming) {
        void useNotificationStore.getState().refresh();
      }
    });

    sock.on("chat:typing", (event: SocketTypingEvent) => {
      if (typingClearTimer) {
        window.clearTimeout(typingClearTimer);
        typingClearTimer = null;
      }
      if (event.isTyping) {
        set({ typingThreadId: event.conversationId });
        typingClearTimer = window.setTimeout(() => {
          set((state) =>
            state.typingThreadId === event.conversationId
              ? { typingThreadId: null }
              : state
          );
        }, 3000);
      } else {
        set((state) =>
          state.typingThreadId === event.conversationId
            ? { typingThreadId: null }
            : state
        );
      }
    });

    sock.on("chat:read-receipt", (event: SocketReadReceiptEvent) => {
      set((state) => ({
        threads: state.threads.map((t) => {
          if (t.threadId !== event.conversationId) return t;
          return {
            ...t,
            messages: t.messages.map((m) =>
              event.readerRole === "GIVER"
                ? { ...m, readByGiver: true }
                : { ...m, readByRecipient: true }
            ),
          };
        }),
      }));
    });
  };

  const loadThreads = async (groupId?: string) => {
    const user = useAuthStore.getState().user;
    if (!user) {
      set({ threads: [], loading: false });
      return;
    }

    set({ loading: true });
    try {
      ensureSocketListeners();
      const existingById = new Map(get().threads.map((t) => [t.threadId, t]));
      const threads = await chatApiService.getThreadsForUser(
        user,
        groupId,
        existingById
      );
      set({ threads, loading: false });
    } catch {
      set({ loading: false });
    }
  };

  return {
    threads: [],
    typingThreadId: null,
    loading: false,
    messagesLoadingThreadId: null,
    socketConnected: false,

    refresh: async (groupId) => {
      await loadThreads(groupId);
    },

    loadThreadMessages: async (threadId, groupId) => {
      if (!chatApiService.canUseChatBackend(threadId)) return;
      ensureSocketListeners();
      void emitJoinConversation(threadId);
      set({ messagesLoadingThreadId: threadId });
      try {
        const { thread, messages } =
          await chatApiService.getConversationMessages(threadId, groupId);
        set((state) => ({
          threads: state.threads.map((t) =>
            t.threadId === threadId ? { ...t, ...thread, messages } : t
          ),
        }));
      } catch {
        // Ignore transient fetch errors; existing state stays visible.
      } finally {
        set((state) =>
          state.messagesLoadingThreadId === threadId
            ? { messagesLoadingThreadId: null }
            : {}
        );
      }
    },

    sendMessage: async (threadId, body, groupId) => {
      const user = useAuthStore.getState().user;
      if (!user) throw new Error("You must be signed in.");
      const clean = body.trim();
      if (!clean) return;

      if (chatApiService.canUseChatBackend(threadId)) {
        ensureSocketListeners();
        emitSocketTyping(threadId, false);

        const target = get().threads.find((t) => t.threadId === threadId);
        const ack = await emitSocketSendMessage(threadId, clean);
        let savedMessage: ChatMessage;

        if (ack.ok && ack.message) {
          savedMessage = chatApiService.mapBackendMessage(
            ack.message,
            target?.groupId ?? groupId ?? "",
            target?.viewerRole ??
              (ack.message.senderRole === "GIVER" ? "giver" : "recipient")
          );
        } else {
          savedMessage = await chatApiService.sendMessage(
            user,
            threadId,
            clean,
            target?.groupId ?? groupId
          );
        }

        set((state) => ({
          threads: state.threads.map((t) => {
            if (t.threadId !== threadId) return t;
            return {
              ...t,
              lastMessage: savedMessage,
              messages: appendUniqueMessage(t.messages, savedMessage),
            };
          }),
        }));
        return;
      }

      // Mock fallback with simulated reply
      mockChatService.sendMessage(user, threadId, clean);
      await loadThreads(groupId);

      set({ typingThreadId: threadId });
      window.setTimeout(() => {
        const reply = mockChatService.appendSimulatedReply(user, threadId, clean);
        set({ typingThreadId: null });
        void loadThreads(groupId);

        if (reply) {
          mockNotificationService.createNotification({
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
          void useNotificationStore.getState().refresh();
        }
      }, 900);
    },

    markThreadRead: async (threadId, groupId) => {
      const user = useAuthStore.getState().user;
      if (!user) return;

      if (chatApiService.canUseChatBackend(threadId)) {
        set((state) => ({
          threads: state.threads.map((t) =>
            t.threadId === threadId ? { ...t, unreadCount: 0 } : t
          ),
        }));
        try {
          await chatApiService.markThreadRead(user, threadId);
          emitSocketMarkRead(threadId);
        } catch (err) {
          toast.error(
            "Could not mark messages read",
            err instanceof Error ? err.message : "Please try again."
          );
        }
        return;
      }

      mockChatService.markThreadRead(user, threadId);
      await loadThreads(groupId);
    },

    emitTyping: (threadId, isTyping) => {
      if (!chatApiService.canUseChatBackend(threadId)) return;
      emitSocketTyping(threadId, isTyping);
    },

    reset: () => {
      disconnectChatSocket();
      socketBound = false;
      if (typingClearTimer) {
        window.clearTimeout(typingClearTimer);
        typingClearTimer = null;
      }
      set({
        threads: [],
        typingThreadId: null,
        loading: false,
        messagesLoadingThreadId: null,
        socketConnected: false,
      });
    },
  };
});

export function selectUnreadChatCount(state: ChatState): number {
  return state.threads.reduce((sum, t) => sum + t.unreadCount, 0);
}
