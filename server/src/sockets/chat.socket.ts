import type { Server as SocketIOServer, Socket } from "socket.io";
import type { AuthenticatedActor } from "../middleware/keri-context.middleware.js";
import {
  ANONYMOUS_SANTA_LABEL,
  chatService,
  type SafeMessageView,
} from "../services/chat.service.js";
import { sendMessageSchema } from "../validators/chat.validator.js";

export interface SocketWithActor extends Socket {
  data: {
    actor: AuthenticatedActor;
  };
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}

export function emitNewChatMessageToUsers(
  io: SocketIOServer,
  params: {
    senderUserId: string;
    peerUserId: string;
    senderView: SafeMessageView;
    peerView: SafeMessageView;
  },
): void {
  io.to(userRoom(params.senderUserId)).emit("chat:message", params.senderView);
  io.to(userRoom(params.peerUserId)).emit("chat:message", params.peerView);
}

export function registerChatSocketHandlers(
  io: SocketIOServer,
  socket: SocketWithActor,
): void {
  const actor = socket.data.actor;

  socket.on(
    "chat:join",
    async (
      payload: { conversationId?: string },
      ack?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      try {
        const conversationId = payload?.conversationId?.trim();
        if (!conversationId) {
          ack?.({ ok: false, error: "conversationId is required" });
          return;
        }
        await chatService.assertConversationMember(actor.id, conversationId);
        await socket.join(`conversation:${conversationId}`);
        ack?.({ ok: true });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : "Unauthorized",
        });
      }
    },
  );

  socket.on(
    "chat:send",
    async (
      payload: { conversationId?: string; body?: string },
      ack?: (res: {
        ok: boolean;
        message?: SafeMessageView;
        error?: string;
      }) => void,
    ) => {
      try {
        const conversationId = payload?.conversationId?.trim();
        if (!conversationId) {
          ack?.({ ok: false, error: "conversationId is required" });
          return;
        }
        const { body } = sendMessageSchema.parse({ body: payload?.body });
        const result = await chatService.sendMessage(
          actor.id,
          conversationId,
          body,
        );

        emitNewChatMessageToUsers(io, {
          senderUserId: actor.id,
          peerUserId: result.peerUserId,
          senderView: result.senderView,
          peerView: result.peerView,
        });

        ack?.({ ok: true, message: result.senderView });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : "Failed to send message",
        });
      }
    },
  );

  socket.on(
    "chat:read",
    async (
      payload: { conversationId?: string },
      ack?: (res: {
        ok: boolean;
        markedCount?: number;
        error?: string;
      }) => void,
    ) => {
      try {
        const conversationId = payload?.conversationId?.trim();
        if (!conversationId) {
          ack?.({ ok: false, error: "conversationId is required" });
          return;
        }
        const { conversation, viewerRole } =
          await chatService.assertConversationMember(actor.id, conversationId);
        const result = await chatService.markAsRead(actor.id, conversationId);
        const peerUserId =
          viewerRole === "GIVER"
            ? conversation.recipientUserId
            : conversation.giverUserId;

        io.to(userRoom(peerUserId)).emit("chat:read-receipt", {
          conversationId,
          readerRole: viewerRole,
        });

        ack?.({ ok: true, markedCount: result.markedCount });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : "Failed to mark read",
        });
      }
    },
  );

  socket.on(
    "chat:typing",
    async (payload: { conversationId?: string; isTyping?: boolean }) => {
      try {
        const conversationId = payload?.conversationId?.trim();
        if (!conversationId) return;

        const { conversation, viewerRole } =
          await chatService.assertConversationMember(actor.id, conversationId);
        const peerUserId =
          viewerRole === "GIVER"
            ? conversation.recipientUserId
            : conversation.giverUserId;

        // Strictly project anonymous label when giver is typing to recipient.
        const senderLabel =
          viewerRole === "GIVER"
            ? ANONYMOUS_SANTA_LABEL
            : conversation.recipientName;

        io.to(userRoom(peerUserId)).emit("chat:typing", {
          conversationId,
          senderLabel,
          isTyping: Boolean(payload?.isTyping),
        });
      } catch {
        // Ignore unauthorized typing pings silently.
      }
    },
  );
}
