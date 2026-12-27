import { io, type Socket } from "socket.io-client";
import {
  DEFAULT_BASE_URL,
  getAccessToken,
  USE_MOCK_SERVICES,
} from "@/services/api/apiClient";

export interface SocketChatMessageEvent {
  id: string;
  conversationId: string;
  senderRole: "GIVER" | "RECIPIENT";
  senderLabel: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface SocketTypingEvent {
  conversationId: string;
  senderLabel: string;
  isTyping: boolean;
}

export interface SocketReadReceiptEvent {
  conversationId: string;
  readerRole: "GIVER" | "RECIPIENT";
}

const DEFAULT_PRODUCTION_SOCKET_URL = "https://secret-santa-oalj.onrender.com";

function resolveSocketUrl(): string | undefined {
  const configuredSocket = (import.meta.env.VITE_SOCKET_URL ?? "").trim();
  if (configuredSocket) {
    try {
      return new URL(configuredSocket).origin;
    } catch {
      // Fall through to the API-derived URL.
    }
  }

  const trimmed = DEFAULT_BASE_URL.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).origin;
    } catch {
      return undefined;
    }
  }

  // When HTTP requests go through the same-origin /api proxy, connect the
  // Socket.IO client straight to the backend origin in production.
  if (import.meta.env.PROD) {
    return DEFAULT_PRODUCTION_SOCKET_URL;
  }
  return undefined;
}

let socket: Socket | null = null;
let socketToken: string | null = null;

export function connectChatSocket(): Socket | null {
  if (USE_MOCK_SERVICES) return null;
  const token = getAccessToken();
  if (!token) return null;

  if (socket && socketToken === token) {
    if (!socket.connected) {
      socket.connect();
    }
    return socket;
  }

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socketToken = token;
  const url = resolveSocketUrl();
  const options = {
    auth: (cb: (data: { token: string | null }) => void) => {
      cb({ token: getAccessToken() });
    },
    withCredentials: true,
    transports: ["websocket", "polling"] as string[],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  };

  socket = url ? io(url, options) : io(options);
  return socket;
}

export function getChatSocket(): Socket | null {
  return socket;
}

export function disconnectChatSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  socketToken = null;
}

export function emitJoinConversation(
  conversationId: string
): Promise<{ ok: boolean; error?: string }> {
  const active = connectChatSocket();
  if (!active || !active.connected) {
    return Promise.resolve({ ok: false, error: "Socket not connected" });
  }
  return new Promise((resolve) => {
    active.emit(
      "chat:join",
      { conversationId },
      (res: { ok: boolean; error?: string } | undefined) => {
        resolve(res ?? { ok: true });
      }
    );
  });
}

export function emitSocketSendMessage(
  conversationId: string,
  body: string
): Promise<{
  ok: boolean;
  message?: SocketChatMessageEvent;
  error?: string;
}> {
  const active = socket;
  if (!active || !active.connected) {
    return Promise.resolve({ ok: false, error: "Socket not connected" });
  }
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ ok: false, error: "Socket ack timeout" });
      }
    }, 3000);

    active.emit(
      "chat:send",
      { conversationId, body },
      (res: { ok: boolean; message?: SocketChatMessageEvent; error?: string } | undefined) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(res ?? { ok: false, error: "No ack" });
      }
    );
  });
}

export function emitSocketMarkRead(conversationId: string): void {
  if (!socket || !socket.connected) return;
  socket.emit("chat:read", { conversationId });
}

export function emitSocketTyping(conversationId: string, isTyping: boolean): void {
  if (!socket || !socket.connected) return;
  socket.emit("chat:typing", { conversationId, isTyping });
}
