import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signActorToken } from "../src/middleware/keri-context.middleware.js";
import { defaultNotificationRepo } from "../src/services/notification.service.js";
import {
  PayoProviderAdapter,
  defaultPaymentRepo,
} from "../src/services/payment.service.js";

describe("Payments API & Verification Rules (Keri — Phase 6)", () => {
  const adminToken = signActorToken({
    id: "usr-admin",
    email: "admin@example.com",
    role: "admin",
  });
  const memberToken = signActorToken({
    id: "usr-member",
    email: "member@example.com",
    role: "participant",
  });
  const otherToken = signActorToken({
    id: "usr-other",
    email: "other@example.com",
    role: "participant",
  });

  beforeEach(() => {
    defaultPaymentRepo.clear();
    defaultNotificationRepo.clear();
    defaultPaymentRepo.seedGroup({
      groupId: "grp-pay-1",
      groupName: "Office Exchange",
      ownerUserId: "usr-admin",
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
      .post("/api/v1/payments/groups/grp-pay-1")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        participantId: "prt-1",
        userId: "usr-member",
        amount: 50,
      });
    expect(created.status).toBe(201);
    const paymentId = created.body.data.payment.id as string;

    // Duplicate record blocked
    const dup = await request(app)
      .post("/api/v1/payments/groups/grp-pay-1")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        participantId: "prt-1",
        userId: "usr-member",
        amount: 50,
      });
    expect(dup.status).toBe(409);

    // Cannot approve an UNPAID record before submission
    const prematureApprove = await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(prematureApprove.status).toBe(400);

    // Invalid receipt MIME rejected
    const badReceipt = await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/submit`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({
        transactionReference: "PAYO-12345",
        receiptMimeType: "application/x-msdownload",
      });
    expect(badReceipt.status).toBe(400);

    // Other user cannot submit on behalf of member
    const wrongUserSubmit = await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/submit`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ transactionReference: "PAYO-12345" });
    expect(wrongUserSubmit.status).toBe(403);

    // Member submits valid Payo receipt
    const submitted = await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/submit`)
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
      .get("/api/v1/payments/groups/grp-pay-1/summary")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(forbiddenSummary.status).toBe(403);

    // Admin rejects with reason
    const rejected = await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/reject`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Blurry screenshot" });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.payment.status).toBe("REJECTED");
    expect(rejected.body.data.payment.rejectionReason).toBe("Blurry screenshot");

    // Cannot approve a REJECTED record until resubmitted
    const approveRejected = await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approveRejected.status).toBe(400);

    // Member resubmits & admin approves
    await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/submit`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ transactionReference: "PAYO-998878" });

    const approved = await request(app)
      .post(`/api/v1/payments/groups/grp-pay-1/${paymentId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.payment.status).toBe("VERIFIED");

    // Summary & history reflect verified 50 ETB
    const summary = await request(app)
      .get("/api/v1/payments/groups/grp-pay-1/summary")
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
