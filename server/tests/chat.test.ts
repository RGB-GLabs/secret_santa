import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signActorToken } from "../src/middleware/keri-context.middleware.js";
import {
  ANONYMOUS_SANTA_LABEL,
  chatService,
  defaultChatRepo,
} from "../src/services/chat.service.js";
import { defaultNotificationRepo } from "../src/services/notification.service.js";
import { attachSocketServer, clearSocketServer } from "../src/sockets/index.js";

describe("Anonymous Chat API & Socket.IO (Keri — Phase 5)", () => {
  const giverUser = {
    id: "usr-oliver-secret",
    email: "oliver.secret@example.com",
    role: "admin" as const,
    fullName: "Oliver SecretName",
  };
  const recipientUser = {
    id: "usr-emma-recv",
    email: "emma@example.com",
    role: "participant" as const,
    fullName: "Emma Participant",
  };
  const intruderUser = {
    id: "usr-intruder",
    email: "intruder@example.com",
    role: "participant" as const,
  };

  const giverToken = signActorToken(giverUser);
  const recipientToken = signActorToken(recipientUser);
  const intruderToken = signActorToken(intruderUser);

  let httpServer: Server | null = null;
  const openClients: ClientSocket[] = [];

  beforeEach(() => {
    defaultChatRepo.clear();
    defaultNotificationRepo.clear();
  });

  afterEach(async () => {
    for (const c of openClients) {
      c.disconnect();
    }
    openClients.length = 0;
    clearSocketServer();
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
      httpServer = null;
    }
  });

  it("enforces conversation authorization and hides giver identity from recipient in REST API", async () => {
    const conv = await chatService.ensureConversationForAssignment({
      groupId: "grp-winter",
      groupName: "Winter Warmth",
      assignmentId: "asg-1",
      giverUserId: giverUser.id,
      recipientUserId: recipientUser.id,
      recipientName: "Emma Participant",
    });

    // Unauthenticated rejected
    const noAuth = await request(app).get("/api/v1/chat/conversations");
    expect(noAuth.status).toBe(401);

    // Unauthorized user blocked from reading or sending
    const readBlocked = await request(app)
      .get(`/api/v1/chat/conversations/${conv.id}/messages`)
      .set("Authorization", `Bearer ${intruderToken}`);
    expect(readBlocked.status).toBe(403);

    const sendBlocked = await request(app)
      .post(`/api/v1/chat/conversations/${conv.id}/messages`)
      .set("Authorization", `Bearer ${intruderToken}`)
      .send({ body: "Snooping" });
    expect(sendBlocked.status).toBe(403);

    // Giver sends anonymous message
    const sent = await request(app)
      .post(`/api/v1/chat/conversations/${conv.id}/messages`)
      .set("Authorization", `Bearer ${giverToken}`)
      .send({ body: "Do you prefer tea or coffee?" });
    expect(sent.status).toBe(201);

    // Recipient lists conversations and fetches history -> ZERO giver identity leaked
    const recvConvs = await request(app)
      .get("/api/v1/chat/conversations")
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(recvConvs.status).toBe(200);
    expect(recvConvs.body.data.conversations).toHaveLength(1);
    expect(recvConvs.body.data.conversations[0].peerLabel).toBe(
      ANONYMOUS_SANTA_LABEL,
    );
    expect(recvConvs.body.data.conversations[0].unreadCount).toBe(1);
    expect(JSON.stringify(recvConvs.body)).not.toContain(giverUser.id);
    expect(JSON.stringify(recvConvs.body)).not.toContain("Oliver");

    const recvHistory = await request(app)
      .get(`/api/v1/chat/conversations/${conv.id}/messages`)
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(recvHistory.status).toBe(200);
    expect(recvHistory.body.data.conversation.peerLabel).toBe(
      ANONYMOUS_SANTA_LABEL,
    );
    expect(recvHistory.body.data.messages[0].senderLabel).toBe(
      ANONYMOUS_SANTA_LABEL,
    );
    expect(JSON.stringify(recvHistory.body)).not.toContain(giverUser.id);

    // Mark as read clears unread count
    const readRes = await request(app)
      .patch(`/api/v1/chat/conversations/${conv.id}/read`)
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.markedCount).toBe(1);

    const unreadAfter = await request(app)
      .get("/api/v1/chat/unread-count")
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(unreadAfter.body.data.unreadCount).toBe(0);
  });

  it("authenticates Socket.IO connections and delivers anonymous real-time messages without leaking giver identity", async () => {
    const conv = await chatService.ensureConversationForAssignment({
      groupId: "grp-winter",
      groupName: "Winter Warmth",
      assignmentId: "asg-socket-1",
      giverUserId: giverUser.id,
      recipientUserId: recipientUser.id,
      recipientName: "Emma Participant",
    });

    httpServer = createServer(app);
    attachSocketServer(httpServer);
    await new Promise<void>((resolve) => httpServer!.listen(0, resolve));
    const port = (httpServer.address() as AddressInfo).port;
    const url = `http://127.0.0.1:${port}`;

    // Unauthenticated socket rejected
    await expect(
      new Promise<void>((resolve, reject) => {
        const badClient = ioClient(url, {
          transports: ["websocket"],
          reconnection: false,
        });
        openClients.push(badClient);
        badClient.on("connect", () =>
          reject(new Error("Should not connect without token")),
        );
        badClient.on("connect_error", (err) => reject(err));
      }),
    ).rejects.toThrow(/Authentication required/i);

    const giverClient = ioClient(url, {
      auth: { token: giverToken },
      transports: ["websocket"],
      reconnection: false,
    });
    const recipientClient = ioClient(url, {
      auth: { token: recipientToken },
      transports: ["websocket"],
      reconnection: false,
    });
    const intruderClient = ioClient(url, {
      auth: { token: intruderToken },
      transports: ["websocket"],
      reconnection: false,
    });
    openClients.push(giverClient, recipientClient, intruderClient);

    await Promise.all([
      new Promise<void>((res) => giverClient.on("connect", () => res())),
      new Promise<void>((res) => recipientClient.on("connect", () => res())),
      new Promise<void>((res) => intruderClient.on("connect", () => res())),
    ]);

    // Intruder cannot join conversation room
    const intruderJoin = await new Promise<{ ok: boolean; error?: string }>(
      (resolve) => {
        intruderClient.emit(
          "chat:join",
          { conversationId: conv.id },
          resolve,
        );
      },
    );
    expect(intruderJoin.ok).toBe(false);

    // Recipient listens for incoming message & typing
    const incomingPromise = new Promise<Record<string, unknown>>((resolve) => {
      recipientClient.on("chat:message", (msg) => resolve(msg));
    });
    const typingPromise = new Promise<Record<string, unknown>>((resolve) => {
      recipientClient.on("chat:typing", (evt) => resolve(evt));
    });

    giverClient.emit("chat:typing", {
      conversationId: conv.id,
      isTyping: true,
    });
    const typingEvent = await typingPromise;
    expect(typingEvent.senderLabel).toBe(ANONYMOUS_SANTA_LABEL);

    const sendAck = await new Promise<{ ok: boolean }>((resolve) => {
      giverClient.emit(
        "chat:send",
        { conversationId: conv.id, body: "Real-time gift hint!" },
        resolve,
      );
    });
    expect(sendAck.ok).toBe(true);

    const received = await incomingPromise;
    expect(received.body).toBe("Real-time gift hint!");
    expect(received.senderLabel).toBe(ANONYMOUS_SANTA_LABEL);
    expect(JSON.stringify(received)).not.toContain(giverUser.id);
    expect(JSON.stringify(received)).not.toContain("Oliver");
  });
});
