import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { io as ioClient, type Socket as ClientSocket } from "socket.io-client";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import {
  emailService,
  type EmailDeliveryResult,
  type EmailMessage,
  type EmailProvider,
} from "../src/services/email.service.js";
import { attachSocketServer, clearSocketServer } from "../src/sockets/index.js";
import { hashPassword, hashToken } from "../src/utils/crypto.js";
import { signAccessToken } from "../src/utils/jwt.js";
import type { createInMemoryPrismaStore } from "./helpers/mock-prisma.js";
import {
  verifyEtService,
  type VerifyEtProvider,
  type VerifyEtVerificationResult,
  type VerifyPaymentInput,
} from "../src/services/verify-et.service.js";

class FakeVerifyEtProvider implements VerifyEtProvider {
  public readonly calls: VerifyPaymentInput[] = [];
  public nextResult: VerifyEtVerificationResult = {
    status: "unavailable",
    verified: false,
    reason: "Verify.ET mocked as unavailable",
  };

  reset(): void {
    this.calls.length = 0;
    this.nextResult = {
      status: "unavailable",
      verified: false,
      reason: "Verify.ET mocked as unavailable",
    };
  }

  setVerified(requestId = "vrf_test_123"): void {
    this.nextResult = {
      status: "verified",
      verified: true,
      requestId,
      amount: env.REGISTRATION_FEE_ETB,
      currency: "ETB",
    };
  }

  setRejected(reason = "Transaction not found"): void {
    this.nextResult = {
      status: "rejected",
      verified: false,
      reason,
    };
  }

  async verifyPayment(input: VerifyPaymentInput): Promise<VerifyEtVerificationResult> {
    this.calls.push(input);
    return this.nextResult;
  }
}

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

class CapturingEmailProvider implements EmailProvider {
  public readonly sentMessages: EmailMessage[] = [];
  public shouldFail = false;

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    if (this.shouldFail) {
      throw new Error("Simulated SMTP failure");
    }
    this.sentMessages.push(message);
    return {
      delivered: true,
      provider: "smtp",
      messageId: `mock-reg-${this.sentMessages.length}`,
    };
  }

  public getLastToken(): string {
    const last = this.sentMessages.at(-1);
    if (!last) {
      throw new Error("No verification email sent");
    }
    const match = last.text.match(/token=([a-f0-9]+)/i);
    if (!match?.[1]) {
      throw new Error("Verification token missing in email");
    }
    return decodeURIComponent(match[1]);
  }
}

describe("Phase 6 — Manual Telebirr 30 ETB Registration & Admin Verification (Keri)", () => {
  let emailProvider: CapturingEmailProvider;
  let verifyProvider: FakeVerifyEtProvider;
  const originalRequirePayment = env.REQUIRE_REGISTRATION_PAYMENT;
  let httpServer: Server | null = null;
  const openClients: ClientSocket[] = [];

  const adminId = "aaaaaaaa-0000-4000-8000-000000000001";
  const normalUserId = "bbbbbbbb-0000-4000-8000-000000000002";

  const basePayload = {
    firstName: "Abebe",
    lastName: "Bikila",
    email: "abebe@example.com",
    password: "StrongPass!123",
  };

  async function seedAdminAndNormalUser() {
    const now = new Date();
    const pwHash = await hashPassword("StrongPass!123");
    mockStore.instance!.tables.users.set(adminId, {
      id: adminId,
      email: "admin@example.com",
      passwordHash: pwHash,
      firstName: "Admin",
      lastName: "Reviewer",
      profilePicture: null,
      role: "ADMIN",
      isEmailVerified: true,
      isActive: true,
      registrationPaymentStatus: "NOT_REQUIRED",
      createdAt: now,
      updatedAt: now,
    });
    mockStore.instance!.tables.users.set(normalUserId, {
      id: normalUserId,
      email: "user@example.com",
      passwordHash: pwHash,
      firstName: "Regular",
      lastName: "User",
      profilePicture: null,
      role: "USER",
      isEmailVerified: true,
      isActive: true,
      registrationPaymentStatus: "NOT_REQUIRED",
      createdAt: now,
      updatedAt: now,
    });

    return {
      adminToken: signAccessToken(adminId, "ADMIN"),
      normalUserToken: signAccessToken(normalUserId, "USER"),
    };
  }

  beforeEach(() => {
    mockStore.instance!.reset();
    emailProvider = new CapturingEmailProvider();
    emailService.setProvider(emailProvider);
    verifyProvider = new FakeVerifyEtProvider();
    verifyEtService.setProvider(verifyProvider);
    env.REQUIRE_REGISTRATION_PAYMENT = true;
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
    env.REQUIRE_REGISTRATION_PAYMENT = originalRequirePayment;
    verifyEtService.resetProvider();
    vi.restoreAllMocks();
  });

  describe("Registration, Telebirr instructions & .env toggle", () => {
    it("creates inactive user and 30 ETB PENDING Telebirr payment with no JWTs or email when REQUIRE_REGISTRATION_PAYMENT=true", async () => {
      const res = await request(app).post("/api/v1/auth/register").send(basePayload);

      expect(res.status).toBe(201);
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect(res.body.data.accessToken).toBeUndefined();
      expect(res.body.data.registrationStatus).toBe("PENDING_PAYMENT");
      expect(res.body.data.user).toMatchObject({
        email: "abebe@example.com",
        firstName: "Abebe",
        isEmailVerified: false,
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.payment).toMatchObject({
        status: "PENDING",
        amount: 30,
        currency: "ETB",
        paymentMethod: "telebirr",
        transactionId: null,
      });
      expect(res.body.data.paymentInstructions).toMatchObject({
        paymentMethod: "telebirr",
        amount: 30,
        currency: "ETB",
        accountNumber: env.TELEBIRR_ACCOUNT_NUMBER,
        accountName: env.TELEBIRR_ACCOUNT_NAME,
      });
      expect(typeof res.body.data.payment.statusToken).toBe("string");

      const dbUser = Array.from(mockStore.instance!.tables.users.values())[0];
      expect(dbUser.isActive).toBe(false);
      expect(dbUser.isEmailVerified).toBe(false);
      expect(dbUser.registrationPaymentStatus).toBe("PENDING");
      expect(emailProvider.sentMessages).toHaveLength(0);
    });

    it("bypasses 30 ETB Telebirr payment and activates user immediately when REQUIRE_REGISTRATION_PAYMENT=false", async () => {
      env.REQUIRE_REGISTRATION_PAYMENT = false;

      const res = await request(app).post("/api/v1/auth/register").send(basePayload);

      expect(res.status).toBe(201);
      expect(res.body.data.registrationStatus).toBe("ACTIVE");
      expect(mockStore.instance!.tables.registrationPayments.size).toBe(0);
      expect(emailProvider.sentMessages).toHaveLength(1);

      const dbUser = Array.from(mockStore.instance!.tables.users.values())[0];
      expect(dbUser.isActive).toBe(true);
      expect(dbUser.registrationPaymentStatus).toBe("NOT_REQUIRED");
    });
  });

  describe("Manual Telebirr transaction ID submission & validation", () => {
    it("transitions PENDING -> PENDING_VERIFICATION on valid transaction ID while keeping account inactive", async () => {
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const statusToken = reg.body.data.payment.statusToken as string;

      const submitRes = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "  tb89x42k10  " });

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.data.payment.status).toBe("PENDING_VERIFICATION");
      expect(submitRes.body.data.payment.transactionId).toBe("TB89X42K10");
      expect(submitRes.body.data.payment.submittedAt).toBeTruthy();

      // Submitting a transaction ID MUST NOT activate the user or send verification email
      const dbUser = Array.from(mockStore.instance!.tables.users.values())[0];
      expect(dbUser.isActive).toBe(false);
      expect(emailProvider.sentMessages).toHaveLength(0);

      // Status polling shows PENDING_VERIFICATION and isActive: false
      const statusRes = await request(app).get(
        `/api/v1/payments/registration/status?token=${statusToken}`,
      );
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.payment.status).toBe("PENDING_VERIFICATION");
      expect(statusRes.body.data.account.isActive).toBe(false);
    });

    it("rejects missing, malformed, and excessively long transaction IDs with 400", async () => {
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const statusToken = reg.body.data.payment.statusToken as string;

      for (const badId of ["", "   ", "123", "INVALID SPACE!", "<script>", "A".repeat(256)]) {
        const res = await request(app)
          .post("/api/v1/payments/registration/submit")
          .send({ statusToken, transactionId: badId });
        expect(res.status).toBe(400);
      }
    });

    it("prevents the same Telebirr transaction ID from being submitted for multiple payments (409)", async () => {
      const reg1 = await request(app).post("/api/v1/auth/register").send(basePayload);
      const reg2 = await request(app)
        .post("/api/v1/auth/register")
        .send({ ...basePayload, email: "second@example.com" });

      const token1 = reg1.body.data.payment.statusToken as string;
      const token2 = reg2.body.data.payment.statusToken as string;

      const first = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken: token1, transactionId: "TBDUPLICATE1" });
      expect(first.status).toBe(200);

      const second = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken: token2, transactionId: "tbduplicate1" });
      expect(second.status).toBe(409);
    });

    it("supports safe resume of pending registration and blocks wrong-password takeover", async () => {
      const first = await request(app).post("/api/v1/auth/register").send(basePayload);
      const firstToken = first.body.data.payment.statusToken as string;

      const wrongPass = await request(app)
        .post("/api/v1/auth/register")
        .send({ ...basePayload, password: "Wrong!Password9" });
      expect(wrongPass.status).toBe(409);

      const resumed = await request(app)
        .post("/api/v1/payments/registration/resume")
        .send({ email: basePayload.email, password: basePayload.password });
      expect(resumed.status).toBe(200);
      expect(resumed.body.data.payment.id).toBe(first.body.data.payment.id);
      expect(resumed.body.data.payment.statusToken).not.toBe(firstToken);

      const oldTokenCheck = await request(app).get(
        `/api/v1/payments/registration/status?token=${firstToken}`,
      );
      expect(oldTokenCheck.status).toBe(404);
    });
  });

  describe("Read-only admin monitoring and Verify.ET-driven activation", () => {
    it("keeps admin payment monitoring read-only and blocks non-admin access (403)", async () => {
      const { normalUserToken } = await seedAdminAndNormalUser();
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const paymentId = reg.body.data.payment.id as string;

      const monitoringEndpoints = [
        request(app).get("/api/v1/payments/admin/registration"),
        request(app).get("/api/v1/payments/admin/registration/pending"),
        request(app).get("/api/v1/payments/admin/registration/approved"),
        request(app).get("/api/v1/payments/admin/registration/rejected"),
        request(app).get(`/api/v1/payments/admin/registration/${paymentId}`),
      ];

      for (const reqCall of monitoringEndpoints) {
        const res = await reqCall.set("Authorization", `Bearer ${normalUserToken}`);
        expect(res.status).toBe(403);
      }
    });

    it("removes manual admin approval/rejection endpoints (404)", async () => {
      const { adminToken } = await seedAdminAndNormalUser();
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const paymentId = reg.body.data.payment.id as string;

      const approve = await request(app)
        .post(`/api/v1/payments/admin/registration/${paymentId}/approve`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({});
      expect(approve.status).toBe(404);

      const reject = await request(app)
        .post(`/api/v1/payments/admin/registration/${paymentId}/reject`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ reason: "Manual rejection should not be possible" });
      expect(reject.status).toBe(404);
    });

    it("lists pending/approved/rejected payments read-only while Verify.ET drives reject and approve outcomes", async () => {
      const { adminToken } = await seedAdminAndNormalUser();

      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const userId = reg.body.data.user.id as string;
      const paymentId = reg.body.data.payment.id as string;
      const statusToken = reg.body.data.payment.statusToken as string;

      // Submit TXN ID while Verify.ET is unavailable -> stays pending in admin monitoring
      await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBWRONG001" });

      const pendingList = await request(app)
        .get("/api/v1/payments/admin/registration/pending")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(pendingList.status).toBe(200);
      expect(pendingList.body.data.payments).toHaveLength(1);
      expect(pendingList.body.data.payments[0].transactionId).toBe("TBWRONG001");

      // Verify.ET definitively rejects on resubmission -> REJECTED, user inactive
      verifyProvider.nextResult = {
        status: "rejected",
        verified: false,
        reason: "Amount received was 10 ETB instead of 30 ETB",
      };
      const rejectedResubmit = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBWRONG001" });
      expect(rejectedResubmit.status).toBe(200);
      expect(rejectedResubmit.body.data.payment).toMatchObject({
        status: "REJECTED",
        rejectionReason: "Amount received was 10 ETB instead of 30 ETB",
      });
      expect(mockStore.instance!.tables.users.get(userId)!.isActive).toBe(false);

      const rejectedList = await request(app)
        .get("/api/v1/payments/admin/registration/rejected")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(rejectedList.body.data.payments).toHaveLength(1);

      // User resubmits corrected reference; Verify.ET confirms -> PAID + active + email
      verifyProvider.setVerified("vrf_reg_corrected");
      const verifiedResubmit = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBCORRECT30" });
      expect(verifiedResubmit.status).toBe(200);
      expect(verifiedResubmit.body.data.payment.status).toBe("PAID");
      expect(verifiedResubmit.body.data.payment.rejectionReason).toBeNull();
      expect(mockStore.instance!.tables.users.get(userId)!.isActive).toBe(true);
      expect(emailProvider.sentMessages).toHaveLength(1);

      // Approved payment transaction ID cannot be modified by user
      const modifyPaid = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBNEWATTEMPT" });
      expect(modifyPaid.status).toBe(409);

      // Approved queue & detail endpoint reflect PAID + Verify.ET notes, without admin reviewer
      const approvedList = await request(app)
        .get(
          `/api/v1/payments/admin/registration/approved?from=${new Date(Date.now() - 86_400_000).toISOString()}`,
        )
        .set("Authorization", `Bearer ${adminToken}`);
      expect(approvedList.status).toBe(200);
      expect(approvedList.body.data.payments).toHaveLength(1);
      expect(approvedList.body.data.payments[0]).toMatchObject({
        status: "PAID",
        reviewedByAdminId: null,
      });
      expect(approvedList.body.data.payments[0].verificationNotes).toContain("Verify.ET");

      const detailRes = await request(app)
        .get(`/api/v1/payments/admin/registration/${paymentId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.payment.user.isActive).toBe(true);
    });

    it("keeps payment PAID and user active even if email delivery fails, allowing resend-verification", async () => {
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const userId = reg.body.data.user.id as string;
      const statusToken = reg.body.data.payment.statusToken as string;

      emailProvider.shouldFail = true;
      verifyProvider.setVerified("vrf_reg_email_fail");
      const approved = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBEMAILFAIL30" });
      expect(approved.status).toBe(200);
      expect(approved.body.data.payment.status).toBe("PAID");
      expect(mockStore.instance!.tables.users.get(userId)!.isActive).toBe(true);
      expect(mockStore.instance!.tables.users.get(userId)!.registrationPaymentStatus).toBe(
        "VERIFIED",
      );

      emailProvider.shouldFail = false;
      const resend = await request(app)
        .post("/api/v1/auth/resend-verification")
        .send({ email: basePayload.email });
      expect(resend.status).toBe(200);
      expect(emailProvider.sentMessages).toHaveLength(1);
    });
  });

  describe("Verify.ET powered payment verification", () => {
    it("automatically verifies a submitted Telebirr transaction, activates the user, and emails verification", async () => {
      verifyProvider.setVerified("vrf_auto_001");
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const userId = reg.body.data.user.id as string;
      const statusToken = reg.body.data.payment.statusToken as string;

      const submitted = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "  tbauto123  " });

      expect(submitted.status).toBe(200);
      expect(submitted.body.data.payment).toMatchObject({
        status: "PAID",
        transactionId: "TBAUTO123",
      });
      expect(submitted.body.data.payment.verifiedAt).toBeTruthy();
      expect(submitted.body.data.paymentInstructions).toBeNull();

      expect(verifyProvider.calls).toHaveLength(1);
      expect(verifyProvider.calls[0]).toMatchObject({
        paymentMethod: "telebirr",
        transactionId: "TBAUTO123",
        expectedAmount: env.REGISTRATION_FEE_ETB,
        expectedCurrency: "ETB",
        settlementAccount: env.TELEBIRR_ACCOUNT_NUMBER,
      });
      expect(verifyProvider.calls[0].idempotencyKey).toContain("TBAUTO123");

      const dbUser = mockStore.instance!.tables.users.get(userId)!;
      expect(dbUser.isActive).toBe(true);
      expect(dbUser.registrationPaymentStatus).toBe("VERIFIED");
      expect(emailProvider.sentMessages).toHaveLength(1);
    });

    it("rejects automatically when Verify.ET cannot verify the transaction and keeps the user inactive", async () => {
      verifyProvider.setRejected("Transaction number not found");
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const userId = reg.body.data.user.id as string;
      const statusToken = reg.body.data.payment.statusToken as string;

      const submitted = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBMISSING1" });

      expect(submitted.status).toBe(200);
      expect(submitted.body.data.payment).toMatchObject({
        status: "REJECTED",
        rejectionReason: "Transaction number not found",
      });
      expect(submitted.body.data.payment.rejectedAt).toBeTruthy();
      expect(mockStore.instance!.tables.users.get(userId)!.isActive).toBe(false);
      expect(emailProvider.sentMessages).toHaveLength(0);
    });

    it("keeps the payment pending when Verify.ET is unavailable and lets the user resubmit to retry", async () => {
      const { adminToken } = await seedAdminAndNormalUser();
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const userId = reg.body.data.user.id as string;
      const paymentId = reg.body.data.payment.id as string;
      const statusToken = reg.body.data.payment.statusToken as string;

      const submitted = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBRETRY001" });
      expect(submitted.body.data.payment.status).toBe("PENDING_VERIFICATION");

      const adminRetry = await request(app)
        .post(`/api/v1/payments/admin/registration/${paymentId}/approve`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({});
      expect(adminRetry.status).toBe(404);

      const row = Array.from(mockStore.instance!.tables.registrationPayments.values())[0];
      expect(row.status).toBe("PENDING_VERIFICATION");
      expect(mockStore.instance!.tables.users.get(userId)!.isActive).toBe(false);

      // User resubmits the same reference; Verify.ET now confirms it
      verifyProvider.setVerified("vrf_reg_retry");
      const retried = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBRETRY001" });
      expect(retried.status).toBe(200);
      expect(retried.body.data.payment.status).toBe("PAID");
      expect(mockStore.instance!.tables.users.get(userId)!.isActive).toBe(true);
      expect(verifyProvider.calls).toHaveLength(2);
    });

    it("supports Telebirr-only options, canonicalizes receipt URLs, and blocks cross-user / cross-table TXN reuse", async () => {
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      expect(reg.body.data.paymentOptions).toEqual({
        telebirr: expect.objectContaining({
          paymentMethod: "telebirr",
          accountNumber: env.TELEBIRR_ACCOUNT_NUMBER,
          accountName: env.TELEBIRR_ACCOUNT_NAME,
        }),
      });

      const userId = reg.body.data.user.id as string;
      const statusToken = reg.body.data.payment.statusToken as string;

      // Unsupported payment methods like cbe are rejected cleanly with 400
      const rejectedMethod = await request(app).post("/api/v1/payments/registration/submit").send({
        statusToken,
        transactionId: "TB778899",
        paymentMethod: "cbe",
      });
      expect(rejectedMethod.status).toBe(400);

      // Submitting a Telebirr receipt URL extracts & stores the canonical TXN ID
      verifyProvider.setVerified("vrf_reg_url");
      const submitted = await request(app).post("/api/v1/payments/registration/submit").send({
        statusToken,
        transactionId: "https://transactioninfo.ethiotelecom.et/receipt/tburl998877",
        paymentMethod: "telebirr",
      });

      expect(submitted.status).toBe(200);
      expect(submitted.body.data.payment).toMatchObject({
        status: "PAID",
        paymentMethod: "telebirr",
        transactionId: "TBURL998877",
      });
      expect(verifyProvider.calls[0]).toMatchObject({
        paymentMethod: "telebirr",
        transactionId: "TBURL998877",
        expectedAmount: env.REGISTRATION_FEE_ETB,
        expectedCurrency: "ETB",
        settlementAccount: env.TELEBIRR_ACCOUNT_NUMBER,
      });
      expect(mockStore.instance!.tables.users.get(userId)!.isActive).toBe(true);

      // Second user trying the same TXN ID (raw or lowercase) is blocked with 409
      const reg2 = await request(app)
        .post("/api/v1/auth/register")
        .send({ ...basePayload, email: "second-user@example.com" });
      const reuse = await request(app).post("/api/v1/payments/registration/submit").send({
        statusToken: reg2.body.data.payment.statusToken,
        transactionId: "tburl998877",
      });
      expect(reuse.status).toBe(409);

      // Cross-table reuse: a TXN ID already used in a group Payment is also blocked for registration
      mockStore.instance!.tables.payments.set("grp-pay-reuse", {
        id: "grp-pay-reuse",
        groupId: "cccccccc-0000-4000-8000-000000000001",
        participantId: "dddddddd-0000-4000-8000-000000000001",
        userId: null,
        amount: 50,
        currency: "ETB",
        provider: "telebirr",
        status: "VERIFIED",
        transactionReference: "TBGRPREUSE01",
        receiptUrl: null,
        receiptFileName: null,
        receiptMimeType: null,
        receiptSizeBytes: null,
        submittedAt: new Date(),
        verifiedByUserId: null,
        verifiedAt: new Date(),
        rejectedAt: null,
        rejectionReason: null,
        verificationNotes: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const crossTable = await request(app).post("/api/v1/payments/registration/submit").send({
        statusToken: reg2.body.data.payment.statusToken,
        transactionId: "TBGRPREUSE01",
      });
      expect(crossTable.status).toBe(409);
    });
  });

  describe("Authentication & access protection matrix", () => {
    it("blocks unpaid users across login, refresh, protected APIs, Socket.IO, and email verification until Verify.ET-verified & email-verified", async () => {
      await seedAdminAndNormalUser();
      const reg = await request(app).post("/api/v1/auth/register").send(basePayload);
      const userId = reg.body.data.user.id as string;
      const statusToken = reg.body.data.payment.statusToken as string;

      await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBGATE1234" });

      // 1. Login denied while PENDING_VERIFICATION
      const loginDenied = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: basePayload.email, password: basePayload.password });
      expect(loginDenied.status).toBe(403);

      // 2. Resend verification sends nothing while unpaid
      await request(app)
        .post("/api/v1/auth/resend-verification")
        .send({ email: basePayload.email });
      expect(emailProvider.sentMessages).toHaveLength(0);

      // 3. Seeded email token cannot verify unpaid user
      mockStore.instance!.tables.emailVerificationTokens.set("tok-unpaid", {
        id: "tok-unpaid",
        userId,
        tokenHash: hashToken("raw_unpaid_token_value_123456"),
        expiresAt: new Date(Date.now() + 3600_000),
        usedAt: null,
        createdAt: new Date(),
      });
      const verifyDenied = await request(app)
        .post("/api/v1/auth/verify-email")
        .send({ token: "raw_unpaid_token_value_123456" });
      expect(verifyDenied.status).toBe(403);

      // 4. Refresh token, protected API, and Socket.IO denied while unpaid
      mockStore.instance!.tables.refreshTokens.set("rt-unpaid", {
        id: "rt-unpaid",
        userId,
        tokenHash: hashToken("raw_refresh_unpaid_1234567890"),
        expiresAt: new Date(Date.now() + 3600_000),
        revokedAt: null,
        createdAt: new Date(),
      });
      const refreshDenied = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", "http://localhost:5173")
        .set("X-CSRF-Token", "csrf-123")
        .set("Cookie", "refresh_token=raw_refresh_unpaid_1234567890; csrf_token=csrf-123");
      expect(refreshDenied.status).toBe(403);

      const accessToken = signAccessToken(userId, "USER");
      const apiDenied = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(apiDenied.status).toBe(403);

      httpServer = createServer(app);
      attachSocketServer(httpServer);
      await new Promise<void>((resolve) => httpServer!.listen(0, resolve));
      const port = (httpServer.address() as AddressInfo).port;
      await expect(
        new Promise<void>((resolve, reject) => {
          const client = ioClient(`http://127.0.0.1:${port}`, {
            auth: { token: accessToken },
            transports: ["websocket"],
            reconnection: false,
          });
          openClients.push(client);
          client.on("connect", () => reject(new Error("Should not connect unpaid")));
          client.on("connect_error", (err) => reject(err));
        }),
      ).rejects.toThrow();

      // 5. Verify.ET confirms the resubmitted payment -> user active, email pending -> login still requires email verification
      verifyProvider.setVerified("vrf_reg_gate");
      const approved = await request(app)
        .post("/api/v1/payments/registration/submit")
        .send({ statusToken, transactionId: "TBGATE1234" });
      expect(approved.status).toBe(200);
      expect(approved.body.data.payment.status).toBe("PAID");

      const loginBeforeEmailVerify = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: basePayload.email, password: basePayload.password });
      expect(loginBeforeEmailVerify.status).toBe(403);

      // 6. Verify email -> normal login succeeds
      const verifyOk = await request(app)
        .post("/api/v1/auth/verify-email")
        .send({ token: emailProvider.getLastToken() });
      expect(verifyOk.status).toBe(200);

      const loginOk = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: basePayload.email, password: basePayload.password });
      expect(loginOk.status).toBe(200);
      expect(loginOk.body.data.accessToken).toBeTruthy();
    });

    it("keeps pre-existing active users (registrationPaymentStatus=NOT_REQUIRED) working normally", async () => {
      await seedAdminAndNormalUser();
      const loginRes = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "user@example.com", password: "StrongPass!123" });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.accessToken).toBeTruthy();
    });

    it("returns platform-wide overview metrics for ADMIN and rejects normal USER (403)", async () => {
      const { adminToken, normalUserToken } = await seedAdminAndNormalUser();

      const forbidden = await request(app)
        .get("/api/v1/payments/admin/overview")
        .set("Authorization", `Bearer ${normalUserToken}`);
      expect(forbidden.status).toBe(403);

      const ok = await request(app)
        .get("/api/v1/payments/admin/overview")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(ok.status).toBe(200);
      expect(ok.body.data.overview.users.total).toBeGreaterThanOrEqual(2);
      expect(ok.body.data.overview.telebirrConfig.registrationFeeEtb).toBe(30);
    });
  });
});
