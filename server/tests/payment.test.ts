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
import {
  PayoProviderAdapter,
  defaultPaymentRepo,
} from "../src/services/payment.service.js";

describe("Payments API & Verification Rules (Keri — Phase 6)", () => {
  const adminId = "91919191-9191-4191-8191-919191919191";
  const memberId = "92929292-9292-4292-8292-929292929292";
  const otherId = "93939393-9393-4393-8393-939393939393";
  const groupId = "94949494-9494-4494-8494-949494949494";

  const adminToken = signAccessToken(adminId, "ADMIN");
  const memberToken = signAccessToken(memberId, "USER");
  const otherToken = signAccessToken(otherId, "USER");

  beforeEach(() => {
    const store = mockStore.instance!;
    store.reset();
    defaultPaymentRepo.clear();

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

    defaultPaymentRepo.seedGroup({
      groupId,
      groupName: "Office Exchange",
      ownerUserId: adminId,
      paymentRequired: true,
    });
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/v1/payments/me");
    expect(res.status).toBe(401);
  });

  it("prevents unverified payment approval and enforces submit -> reject/approve workflow", async () => {
    // Admin creates record
    const created = await request(app)
      .post(`/api/v1/payments/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        participantId: "prt-1",
        userId: memberId,
        amount: 50,
      });
    expect(created.status).toBe(201);
    const paymentId = created.body.data.payment.id as string;

    // Duplicate record blocked
    const dup = await request(app)
      .post(`/api/v1/payments/groups/${groupId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        participantId: "prt-1",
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
        transactionReference: "PAYO-12345",
        receiptMimeType: "application/x-msdownload",
      });
    expect(badReceipt.status).toBe(400);

    // Other user cannot submit on behalf of member
    const wrongUserSubmit = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/submit`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ transactionReference: "PAYO-12345" });
    expect(wrongUserSubmit.status).toBe(403);

    // Member submits valid Payo receipt
    const submitted = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/submit`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({
        transactionReference: "PAYO-998877",
        receiptFileName: "receipt.png",
        receiptMimeType: "image/png",
        receiptSizeBytes: 24500,
        receiptUrl: "https://example.com/receipt.png",
      });
    expect(submitted.status).toBe(200);
    expect(submitted.body.data.payment.status).toBe("PENDING_VERIFICATION");

    // Non-admin cannot view group summary or approve
    const forbiddenSummary = await request(app)
      .get(`/api/v1/payments/groups/${groupId}/summary`)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(forbiddenSummary.status).toBe(403);

    // Admin rejects with reason
    const rejected = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/reject`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Blurry screenshot" });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.payment.status).toBe("REJECTED");
    expect(rejected.body.data.payment.rejectionReason).toBe("Blurry screenshot");

    // Cannot approve a REJECTED record until resubmitted
    const approveRejected = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approveRejected.status).toBe(400);

    // Member resubmits & admin approves
    await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/submit`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ transactionReference: "PAYO-998878" });

    const approved = await request(app)
      .post(`/api/v1/payments/groups/${groupId}/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.payment.status).toBe("VERIFIED");

    // Summary & history reflect verified 50 ETB
    const summary = await request(app)
      .get(`/api/v1/payments/groups/${groupId}/summary`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data.summary).toMatchObject({
      totalParticipants: 1,
      expectedAmount: 50,
      collectedAmount: 50,
      verifiedCount: 1,
      pendingCount: 0,
    });

    const history = await request(app)
      .get("/api/v1/payments/me")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(history.status).toBe(200);
    expect(history.body.data.payments).toHaveLength(1);
  });

  it("verifies Payo webhook HMAC signatures via PaymentProviderAdapter", async () => {
    const adapter = new PayoProviderAdapter("test-webhook-secret");
    const checkout = await adapter.createCheckoutReference({
      groupId: "grp-1",
      participantId: "prt-1",
      amount: 50,
      currency: "ETB",
    });
    expect(checkout.reference).toMatch(/^PAYO-[A-F0-9]{6}$/);
    expect(adapter.verifyWebhookSignature("{}", "bad-sig")).toBe(false);
  });
});
