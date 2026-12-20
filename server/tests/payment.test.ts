import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

describe("Group Payments API & Verification Rules (Keri — Phase 6)", () => {
  const adminId = "91919191-9191-4191-8191-919191919191";
  const memberId = "92929292-9292-4292-8292-929292929292";
  const otherId = "93939393-9393-4393-8393-939393939393";
  const groupId = "94949494-9494-4494-8494-949494949494";
  const participantId = "95959595-9595-4595-8595-959595959595";
  const participant2Id = "96969696-9696-4696-8696-969696969696";

  const adminToken = signAccessToken(adminId, "ADMIN");
  const memberToken = signAccessToken(memberId, "USER");
  const otherToken = signAccessToken(otherId, "USER");

  beforeEach(() => {
    const store = mockStore.instance!;
    store.reset();

    const now = new Date();
    for (const [id, email, role] of [
      [adminId, "admin@example.com", "ADMIN"],
      [memberId, "member@example.com", "USER"],
      [otherId, "other@example.com", "USER"],
    ] as const) {
      store.tables.users.set(id, {
        id,
        email,
        passwordHash: "hash",
        firstName: role,
        lastName: "User",
        profilePicture: null,
        role,
        isEmailVerified: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    store.tables.groups.set(groupId, {
      id: groupId,
      name: "Office Exchange",
      description: null,
      status: "ACTIVE",
      visibility: "PRIVATE",
      budget: 500,
      participationFee: 50,
      currency: "ETB",
      registrationDeadline: null,
      drawDate: null,
      revealDate: null,
      createdById: adminId,
      createdAt: now,
      updatedAt: now,
    });

    store.tables.groupMemberships.set("mem-admin-pay", {
      id: "mem-admin-pay",
      groupId,
      userId: adminId,
      role: "ADMIN",
      joinedAt: now,
    });

    store.tables.participants.set(participantId, {
      id: participantId,
      groupId,
      userId: memberId,
      firstName: "Member",
      lastName: "User",
      email: "member@example.com",
      phone: null,
      gender: "female",
      registrationStatus: "CONFIRMED",
      paymentStatus: "UNPAID",
      createdAt: now,
      updatedAt: now,
    });

    store.tables.participants.set(participant2Id, {
      id: participant2Id,
      groupId,
      userId: otherId,
      firstName: "Other",
      lastName: "User",
      email: "other@example.com",
      phone: null,
      gender: "male",
      registrationStatus: "CONFIRMED",
      paymentStatus: "UNPAID",
      createdAt: now,
      updatedAt: now,
    });
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/v1/payments/me");
    expect(res.status).toBe(401);
  });

  it("prevents unverified payment approval and enforces submit -> reject/approve workflow with Prisma persistence", async () => {
    // Admin creates record (defaults to telebirr)
    const created = await request(app)
      .post(`/api/v1/payments/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        participantId,
        userId: memberId,
        amount: 50,
      });
    expect(created.status).toBe(201);
    expect(created.body.data.payment.provider).toBe("telebirr");
    const paymentId = created.body.data.payment.id as string;

    // Duplicate record blocked
    const dup = await request(app)
      .post(`/api/v1/payments/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        participantId,
        userId: memberId,
        amount: 50,
      });
    expect(dup.status).toBe(409);

    // Cannot approve an UNPAID record before submission
    const prematureApprove = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(prematureApprove.status).toBe(400);

    // Invalid receipt MIME rejected
    const badReceipt = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/submit`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({
        transactionReference: "TB998877AA",
        receiptMimeType: "application/x-msdownload",
      });
    expect(badReceipt.status).toBe(400);

    // Other user cannot submit on behalf of member
    const wrongUserSubmit = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/submit`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ transactionReference: "TB998877AA" });
    expect(wrongUserSubmit.status).toBe(403);

    // Member submits valid Telebirr reference + receipt
    const submitted = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/submit`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({
        transactionReference: "tb998877aa",
        receiptFileName: "receipt.png",
        receiptMimeType: "image/png",
        receiptSizeBytes: 24500,
        receiptUrl: "https://example.com/receipt.png",
      });
    expect(submitted.status).toBe(200);
    expect(submitted.body.data.payment.status).toBe("PENDING_VERIFICATION");
    expect(submitted.body.data.payment.transactionReference).toBe("TB998877AA");
    expect(mockStore.instance!.tables.participants.get(participantId)?.paymentStatus).toBe("PENDING");

    // Duplicate Telebirr transaction ID on another participant is blocked with 409
    const otherPayment = await request(app)
      .post(`/api/v1/payments/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ participantId: participant2Id, userId: otherId, amount: 50 });
    expect(otherPayment.status).toBe(201);

    const dupRefSubmit = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${otherPayment.body.data.payment.id}/submit`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ transactionReference: "TB998877AA" });
    expect(dupRefSubmit.status).toBe(409);

    // Non-admin cannot view group summary or approve
    const forbiddenSummary = await request(app)
      .get(`/api/v1/payments/groups/${groupId}/summary`)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(forbiddenSummary.status).toBe(403);

    // Admin rejects with reason
    const rejected = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/reject`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Transaction ID not found in Telebirr" });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.payment.status).toBe("REJECTED");
    expect(rejected.body.data.payment.rejectionReason).toBe("Transaction ID not found in Telebirr");
    expect(mockStore.instance!.tables.participants.get(participantId)?.paymentStatus).toBe("REJECTED");

    // Cannot approve a REJECTED record until resubmitted
    const approveRejected = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approveRejected.status).toBe(400);

    // Member resubmits corrected Telebirr TXN ID & admin approves -> participant syncs to PAID
    await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/submit`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ transactionReference: "TB998878BB" });

    const approved = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.payment.status).toBe("VERIFIED");
    expect(mockStore.instance!.tables.participants.get(participantId)?.paymentStatus).toBe("PAID");

    // Summary & history reflect verified 50 ETB
    const summary = await request(app)
      .get(`/api/v1/payments/groups/${groupId}/summary`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data.summary).toMatchObject({
      totalParticipants: 2,
      expectedAmount: 100,
      collectedAmount: 50,
      verifiedCount: 1,
      unpaidCount: 1,
      pendingCount: 0,
    });

    const history = await request(app)
      .get("/api/v1/payments/me")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(history.status).toBe(200);
    expect(history.body.data.payments).toHaveLength(1);
  });

  it("auto-ensures UNPAID Telebirr payment records for active participants in a paid group", async () => {
    const mine = await request(app)
      .get(`/api/v1/payments/groups/${groupId}/me`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(mine.status).toBe(200);
    expect(mine.body.data.payment.status).toBe("UNPAID");
    expect(mine.body.data.payment.amount).toBe(50);
    expect(mine.body.data.payment.provider).toBe("telebirr");

    const list = await request(app)
      .get(`/api/v1/payments/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(list.status).toBe(200);
    expect(list.body.data.payments).toHaveLength(2);
  });
});
