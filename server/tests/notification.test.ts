import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  emailService,
  type EmailDeliveryResult,
  type EmailMessage,
  type EmailProvider,
} from "../src/services/email.service.js";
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
import { notificationService } from "../src/services/notification.service.js";
import { invitationService } from "../src/services/invitation.service.js";
import {
  resetDrawContextProvider,
  setDrawContextProvider,
} from "../src/services/draw-context.service.js";
import { executeGroupDraw } from "../src/services/draw.service.js";
import { chatService } from "../src/services/chat.service.js";

class CapturingEmailProvider implements EmailProvider {
  public readonly sent: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    this.sent.push(message);
    return { delivered: true, provider: "smtp", messageId: "mock-msg-id" };
  }
}

describe("Notifications API & Service (Keri — Phase 5)", () => {
  const userAId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const userBId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const groupId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

  const userAToken = signAccessToken(userAId, "USER");
  const userBToken = signAccessToken(userBId, "USER");
  let emailProvider: CapturingEmailProvider;

  beforeEach(() => {
    const store = mockStore.instance!;
    store.reset();
    emailProvider = new CapturingEmailProvider();
    emailService.setProvider(emailProvider);

    const now = new Date();
    for (const [id, email, firstName] of [
      [userAId, "a@example.com", "Alice"],
      [userBId, "b@example.com", "Bob"],
    ] as const) {
      store.tables.users.set(id, {
        id,
        email,
        passwordHash: "hash",
        firstName,
        lastName: "User",
        profilePicture: null,
        role: "USER",
        isEmailVerified: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  });

  afterEach(() => {
    resetDrawContextProvider();
    emailService.setProvider(new CapturingEmailProvider());
  });

  it("rejects unauthenticated access with 401", async () => {
    const res = await request(app).get("/api/v1/notifications");
    expect(res.status).toBe(401);
  });

  it("creates domain & email notifications, lists with filters, and updates read status", async () => {
    const invite = await notificationService.notifyGroupInvitation({
      userId: userAId,
      recipientEmail: "a@example.com",
      groupId,
      groupName: "Winter Exchange",
      invitationCode: "WIN26X",
    });
    await notificationService.notifyDrawComplete({
      userId: userAId,
      recipientEmail: "a@example.com",
      groupId,
      groupName: "Winter Exchange",
      isAdmin: false,
    });
    await notificationService.notifyPaymentStatus({
      userId: userAId,
      groupId,
      groupName: "Winter Exchange",
      status: "VERIFIED",
    });

    expect(emailProvider.sent).toHaveLength(2);
    expect(emailProvider.sent[0].template).toBe("notification");
    expect(invite.emailSent).toBe(true);

    const listAll = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(listAll.status).toBe(200);
    expect(listAll.body.data.notifications).toHaveLength(3);
    expect(listAll.body.data.unreadCount).toBe(3);

    const markSingle = await request(app)
      .patch(`/api/v1/notifications/${invite.id}/read`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(markSingle.status).toBe(200);
    expect(markSingle.body.data.notification.read).toBe(true);

    const unreadOnly = await request(app)
      .get("/api/v1/notifications?unreadOnly=true")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(unreadOnly.status).toBe(200);
    expect(unreadOnly.body.data.notifications).toHaveLength(2);
    expect(unreadOnly.body.data.unreadCount).toBe(2);

    const markAll = await request(app)
      .patch("/api/v1/notifications/read-all")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.markedCount).toBe(2);

    const countRes = await request(app)
      .get("/api/v1/notifications/unread-count")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(countRes.status).toBe(200);
    expect(countRes.body.data.unreadCount).toBe(0);
  });

  it("prevents other users from reading or deleting another user's notification", async () => {
    const n = await notificationService.createNotification({
      userId: userAId,
      type: "NEW_MESSAGE",
      title: "Secret message",
      message: "Hello!",
    });

    const markForbidden = await request(app)
      .patch(`/api/v1/notifications/${n.id}/read`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(markForbidden.status).toBe(403);

    const deleteForbidden = await request(app)
      .delete(`/api/v1/notifications/${n.id}`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(deleteForbidden.status).toBe(403);

    const deleteOwner = await request(app)
      .delete(`/api/v1/notifications/${n.id}`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(deleteOwner.status).toBe(200);
  });

  it("sends GROUP_INVITATION notification automatically when inviting an existing user", async () => {
    const store = mockStore.instance!;
    const now = new Date();
    store.tables.groups.set(groupId, {
      id: groupId,
      name: "Snowflake Squad",
      description: null,
      status: "OPEN",
      visibility: "PRIVATE",
      budget: 500,
      participationFee: null,
      currency: "ETB",
      registrationDeadline: null,
      drawDate: null,
      revealDate: null,
      createdById: userAId,
      createdAt: now,
      updatedAt: now,
    });
    store.tables.groupMemberships.set("mem-a", {
      id: "mem-a",
      groupId,
      userId: userAId,
      role: "ADMIN",
      joinedAt: now,
    });

    const inv = await invitationService.createInvitation(groupId, userAId, {
      email: "b@example.com",
    });
    expect(inv.code).toBeTruthy();

    const listBob = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${userBToken}`);
    expect(listBob.status).toBe(200);
    expect(listBob.body.data.notifications).toHaveLength(1);
    expect(listBob.body.data.notifications[0].type).toBe("GROUP_INVITATION");
    expect(emailProvider.sent).toHaveLength(1);
  });

  it("provisions anonymous conversations and sends draw notifications on executeGroupDraw", async () => {
    const store = mockStore.instance!;
    const now = new Date();
    store.tables.groups.set(groupId, {
      id: groupId,
      name: "Draw Hook Group",
      description: null,
      status: "OPEN",
      visibility: "PRIVATE",
      budget: 500,
      participationFee: null,
      currency: "ETB",
      registrationDeadline: new Date(Date.now() - 86_400_000),
      drawDate: null,
      revealDate: null,
      createdById: userAId,
      createdAt: now,
      updatedAt: now,
    });

    setDrawContextProvider({
      async getGroupDrawContext(id) {
        if (id !== groupId) return null;
        return {
          id: groupId,
          name: "Draw Hook Group",
          avatar: null,
          status: "registration_closed",
          ownerId: userAId,
          adminUserIds: [userAId],
          memberUserIds: [userAId, userBId],
          requirePayment: false,
          registrationDeadline: new Date(Date.now() - 86_400_000),
          drawDate: now,
          revealAt: null,
          exchangeDate: null,
          matchingPolicy: {
            noSelfAssignment: true,
            oneToOne: true,
            maximizeCrossGender: true,
            allowSameGenderFallback: true,
            requirePaidIfEnabled: false,
          },
          participants: [
            {
              id: "11111111-0000-4000-8000-000000000001",
              groupId,
              fullName: "Alice User",
              participantId: "P-01",
              gender: "female",
              email: "a@example.com",
              userId: userAId,
              registrationStatus: "registered",
              paymentStatus: "unpaid",
            },
            {
              id: "11111111-0000-4000-8000-000000000002",
              groupId,
              fullName: "Bob User",
              participantId: "P-02",
              gender: "male",
              email: "b@example.com",
              userId: userBId,
              registrationStatus: "registered",
              paymentStatus: "unpaid",
            },
          ],
        };
      },
      async getUserGroupContexts() {
        return [];
      },
      async markGroupDrawCompleted() {},
    });

    await executeGroupDraw(userAId, groupId);

    const aliceNotifs = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(aliceNotifs.status).toBe(200);
    const aliceTypes = aliceNotifs.body.data.notifications.map(
      (n: { type: string }) => n.type,
    );
    expect(aliceTypes).toContain("DRAW_COMPLETE");
    expect(aliceTypes).toContain("ASSIGNMENT_READY");

    const bobNotifs = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${userBToken}`);
    expect(bobNotifs.status).toBe(200);
    expect(bobNotifs.body.data.notifications[0].type).toBe("ASSIGNMENT_READY");

    const bobConvs = await chatService.listConversations(userBId, groupId);
    expect(bobConvs).toHaveLength(2);
    expect(bobConvs.some((c) => c.viewerRole === "RECIPIENT" && c.peerLabel === "Your Secret Santa")).toBe(true);
    expect(bobConvs.some((c) => c.viewerRole === "GIVER" && c.peerLabel === "Alice User")).toBe(true);
  });
});
