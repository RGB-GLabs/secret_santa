import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signActorToken } from "../src/middleware/keri-context.middleware.js";
import {
  defaultNotificationEmailAdapter,
  defaultNotificationRepo,
  notificationService,
} from "../src/services/notification.service.js";

describe("Notifications API & Service (Keri — Phase 5)", () => {
  const userAToken = signActorToken({
    id: "usr-a",
    email: "a@example.com",
    role: "participant",
  });
  const userBToken = signActorToken({
    id: "usr-b",
    email: "b@example.com",
    role: "participant",
  });

  beforeEach(() => {
    defaultNotificationRepo.clear();
    defaultNotificationEmailAdapter.clear();
  });

  it("rejects unauthenticated access with 401", async () => {
    const res = await request(app).get("/api/v1/notifications");
    expect(res.status).toBe(401);
  });

  it("creates domain & email notifications, lists with filters, and updates read status", async () => {
    const invite = await notificationService.notifyGroupInvitation({
      userId: "usr-a",
      recipientEmail: "a@example.com",
      groupId: "grp-1",
      groupName: "Winter Exchange",
      invitationCode: "WIN26X",
    });
    await notificationService.notifyDrawComplete({
      userId: "usr-a",
      recipientEmail: "a@example.com",
      groupId: "grp-1",
      groupName: "Winter Exchange",
      isAdmin: false,
    });
    await notificationService.notifyPaymentStatus({
      userId: "usr-a",
      groupId: "grp-1",
      groupName: "Winter Exchange",
      status: "VERIFIED",
    });

    expect(defaultNotificationEmailAdapter.sent).toHaveLength(2);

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
      userId: "usr-a",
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
});
