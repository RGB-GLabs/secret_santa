import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../src/utils/jwt.js";
import type { createInMemoryPrismaStore } from "./helpers/mock-prisma.js";

const mockStore = vi.hoisted(() => ({
  instance: null as ReturnType<typeof createInMemoryPrismaStore> | null,
}));

vi.mock("../src/config/database.js", async () => {
  const { createInMemoryPrismaStore } = await import("./helpers/mock-prisma.js");
  const store = createInMemoryPrismaStore();
  mockStore.instance = store;
  return {
    prisma: store.client,
    connectDatabase: vi.fn(),
    disconnectDatabase: vi.fn(),
    checkDatabaseConnection: vi.fn().mockResolvedValue(true),
  };
});

import { app } from "../src/app.js";
import { ANONYMOUS_SANTA_LABEL, chatService } from "../src/services/chat.service.js";
import { attachSocketServer, clearSocketServer } from "../src/sockets/index.js";

describe("Anonymous Chat API & Socket.IO (Keri — Phase 5)", () => {
  const giverUser = {
    id: "10101010-1010-4010-8010-101010101010",
    email: "oliver.secret@example.com",
    role: "ADMIN" as const,
    firstName: "Oliver",
    lastName: "SecretName",
  };
  const recipientUser = {
    id: "20202020-2020-4020-8020-202020202020",
    email: "emma@example.com",
    role: "USER" as const,
    firstName: "Emma",
    lastName: "Participant",
  };
  const intruderUser = {
    id: "30303030-3030-4030-8030-303030303030",
    email: "intruder@example.com",
    role: "USER" as const,
    firstName: "Intruder",
    lastName: "Snooper",
  };
  const groupId = "40404040-4040-4040-8040-404040404040";
  const assignmentId = "50505050-5050-4050-8050-505050505050";

  const giverToken = signAccessToken(giverUser.id, giverUser.role);
  const recipientToken = signAccessToken(recipientUser.id, recipientUser.role);
  const intruderToken = signAccessToken(intruderUser.id, intruderUser.role);

  let httpServer: Server | null = null;
  const openClients: ClientSocket[] = [];

  function seedChatContext() {
    const store = mockStore.instance!;
    const now = new Date();
    for (const u of [giverUser, recipientUser, intruderUser]) {
      store.tables.users.set(u.id, {
        id: u.id,
        email: u.email,
        passwordHash: "hash",
        firstName: u.firstName,
        lastName: u.lastName,
        profilePicture: null,
        role: u.role,
        isEmailVerified: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
    store.tables.groups.set(groupId, {
      id: groupId,
      name: "Winter Warmth",
      description: null,
      status: "DRAWN",
      visibility: "PRIVATE",
      avatar: "tree",
      budget: 500,
      currency: "ETB",
      registrationDeadline: null,
      drawDate: null,
      revealDate: null,
      createdById: giverUser.id,
      createdAt: now,
      updatedAt: now,
    });
    store.tables.assignments.set(assignmentId, {
      id: assignmentId,
      drawId: "60606060-6060-4060-8060-606060606060",
      groupId,
      giverParticipantId: "70707070-7070-4070-8070-707070707070",
      giverUserId: giverUser.id,
      recipientParticipantId: "80808080-8080-4080-8080-808080808080",
      recipientUserId: recipientUser.id,
      recipientName: "Emma Participant",
      recipientGender: "female",
      isCrossGender: true,
      isRevealed: false,
      revealedAt: null,
      createdAt: now,
    });
  }

  beforeEach(() => {
    mockStore.instance!.reset();
    seedChatContext();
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
    // Unauthenticated rejected
    const noAuth = await request(app).get("/api/v1/chat/conversations");
    expect(noAuth.status).toBe(401);

    // Listing auto-discovers conversations from assignments cleanly
    const giverConvs = await request(app)
      .get("/api/v1/chat/conversations")
      .set("Authorization", `Bearer ${giverToken}`);
    expect(giverConvs.status).toBe(200);
    expect(giverConvs.body.data.conversations).toHaveLength(1);
    expect(giverConvs.body.data.conversations[0].groupAvatar).toBe("tree");
    const convId = giverConvs.body.data.conversations[0].id as string;

    // Unauthorized user blocked from reading or sending
    const readBlocked = await request(app)
      .get(`/api/v1/chat/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${intruderToken}`);
    expect(readBlocked.status).toBe(403);

    const sendBlocked = await request(app)
      .post(`/api/v1/chat/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${intruderToken}`)
      .send({ body: "Snooping" });
    expect(sendBlocked.status).toBe(403);

    // Giver sends anonymous message
    const sent = await request(app)
      .post(`/api/v1/chat/conversations/${convId}/messages`)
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
      .get(`/api/v1/chat/conversations/${convId}/messages`)
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(recvHistory.status).toBe(200);
    expect(recvHistory.body.data.conversation.peerLabel).toBe(
      ANONYMOUS_SANTA_LABEL,
    );
    expect(recvHistory.body.data.conversation.groupAvatar).toBe("tree");
    expect(recvHistory.body.data.messages[0].senderLabel).toBe(
      ANONYMOUS_SANTA_LABEL,
    );
    expect(JSON.stringify(recvHistory.body)).not.toContain(giverUser.id);

    // Mark as read clears unread count
    const readRes = await request(app)
      .patch(`/api/v1/chat/conversations/${convId}/read`)
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.markedCount).toBe(1);

    const unreadAfter = await request(app)
      .get("/api/v1/chat/unread-count")
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(unreadAfter.body.data.unreadCount).toBe(0);
  });

  it("authenticates Socket.IO connections and delivers anonymous real-time messages without leaking giver identity", async () => {
    await chatService.ensureConversationsForGroup(groupId);
    const listRes = await request(app)
      .get("/api/v1/chat/conversations")
      .set("Authorization", `Bearer ${giverToken}`);
    const convId = listRes.body.data.conversations[0].id as string;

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
          { conversationId: convId },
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
      conversationId: convId,
      isTyping: true,
    });
    const typingEvent = await typingPromise;
    expect(typingEvent.senderLabel).toBe(ANONYMOUS_SANTA_LABEL);

    const sendAck = await new Promise<{ ok: boolean }>((resolve) => {
      giverClient.emit(
        "chat:send",
        { conversationId: convId, body: "Real-time gift hint!" },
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
