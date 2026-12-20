import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { prisma } from "../config/database.js";
import { env } from "../config/env.js";
import { createOriginValidator, parseAllowedOrigins } from "../utils/cors.js";
import { verifyAccessToken } from "../utils/jwt.js";
import type { SafeMessageView } from "../services/chat.service.js";
import {
  emitNewChatMessageToUsers,
  registerChatSocketHandlers,
  userRoom,
  type SocketWithActor,
} from "./chat.socket.js";

let ioInstance: SocketIOServer | null = null;

function extractSocketToken(
  handshakeAuthToken: unknown,
  authHeader: unknown,
): string | null {
  if (typeof handshakeAuthToken === "string" && handshakeAuthToken.trim()) {
    return handshakeAuthToken.trim();
  }
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const t = authHeader.slice("Bearer ".length).trim();
    return t || null;
  }
  return null;
}

export function attachSocketServer(httpServer: HttpServer): SocketIOServer {
  const allowedOrigins = parseAllowedOrigins(
    env.SOCKET_CORS_ORIGIN,
    env.FRONTEND_URL,
    env.APP_URL,
    env.ADMIN_URL,
    env.CORS_ORIGINS,
  );
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: createOriginValidator(allowedOrigins),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const token = extractSocketToken(
      socket.handshake.auth?.token,
      socket.handshake.headers.authorization,
    );
    if (!token) {
      next(new Error("Authentication required"));
      return;
    }

    try {
      const payload = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          role: true,
          isEmailVerified: true,
          isActive: true,
          registrationPaymentStatus: true,
        },
      });
      if (
        !user ||
        !user.isActive ||
        (env.REQUIRE_REGISTRATION_PAYMENT &&
          user.registrationPaymentStatus === "PENDING")
      ) {
        next(new Error("Invalid or inactive user session"));
        return;
      }

      (socket as SocketWithActor).data.actor = {
        id: user.id,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
      };
      next();
    } catch {
      next(new Error("Invalid or expired authentication token"));
    }
  });

  io.on("connection", (rawSocket) => {
    const socket = rawSocket as SocketWithActor;
    const actor = socket.data.actor;
    void socket.join(userRoom(actor.id));
    registerChatSocketHandlers(io, socket);
  });

  ioInstance = io;
  return io;
}

export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}

export function clearSocketServer(): void {
  ioInstance = null;
}

export function emitNewChatMessage(params: {
  senderUserId: string;
  peerUserId: string;
  senderView: SafeMessageView;
  peerView: SafeMessageView;
}): void {
  if (!ioInstance) return;
  emitNewChatMessageToUsers(ioInstance, params);
}
