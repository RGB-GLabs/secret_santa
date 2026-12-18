/**
 * Stub for src/sockets/index.ts used in all test environments.
 * Prevents socket.io from being loaded (requires a live HTTP server).
 */
import type { Server as HttpServer } from "node:http";

export function initSocketServer(_httpServer: HttpServer): void {
  // no-op in tests
}

export function emitNewChatMessage(
  _conversationId: string,
  _message: unknown,
): void {
  // no-op in tests
}

export function getSocketServer() {
  return null;
}
