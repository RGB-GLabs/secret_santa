import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import request, { type Response as SupertestResponse } from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import { createAuthRateLimiter } from "../src/middleware/rate-limit.middleware.js";
import {
  BrevoEmailProvider,
  emailService,
  type EmailDeliveryResult,
  type EmailMessage,
  type EmailProvider,
} from "../src/services/email.service.js";
import { parseEnv } from "../src/config/env.js";
import { hashToken } from "../src/utils/crypto.js";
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

class CapturingEmailProvider implements EmailProvider {
  public readonly sentMessages: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    this.sentMessages.push(message);
    return { delivered: true, provider: "smtp", messageId: `mock-${this.sentMessages.length}` };
  }

  public getLastToken(): string {
    const last = this.sentMessages.at(-1);
    if (!last) {
      throw new Error("No email messages captured");
    }
    const match = last.text.match(/token=([a-f0-9]+)/i);
    if (!match?.[1]) {
      throw new Error("Token not found in captured email");
    }
    return decodeURIComponent(match[1]);
  }
}

function extractSessionCookies(res: SupertestResponse): {
  cookieHeader: string;
  refreshToken: string;
  csrfToken: string;
} {
  const rawSetCookie = res.headers["set-cookie"];
  const cookiesArray = Array.isArray(rawSetCookie)
    ? rawSetCookie
    : rawSetCookie
      ? [rawSetCookie]
      : [];

  let refreshToken = "";
  let csrfToken = "";

  for (const cookieStr of cookiesArray) {
    const [nameValue] = cookieStr.split(";");
    if (!nameValue) continue;
    const eqIndex = nameValue.indexOf("=");
    if (eqIndex === -1) continue;
    const name = nameValue.slice(0, eqIndex).trim();
    const val = nameValue.slice(eqIndex + 1).trim();

    if (name === "refresh_token") refreshToken = val;
    if (name === "csrf_token") csrfToken = val;
  }

  return {
    cookieHeader: `refresh_token=${refreshToken}; csrf_token=${csrfToken}`,
    refreshToken,
    csrfToken,
  };
}

describe("Phase 2 — Authentication Endpoints & Security", () => {
  let mockEmailProvider: CapturingEmailProvider;

  beforeEach(() => {
    mockStore.instance?.reset();
    mockEmailProvider = new CapturingEmailProvider();
    emailService.setProvider(mockEmailProvider);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function registerAndVerifyUser(overrides?: {
    email?: string;
    password?: string;
    firstName?: string;
    lastName?: string;
    gender?: "FEMALE" | "MALE";
  }) {
    const payload = {
      firstName: overrides?.firstName ?? "Mahi",
      lastName: overrides?.lastName ?? "Tesfaye",
      gender: overrides?.gender ?? "FEMALE",
      email: overrides?.email ?? "Mahi@Example.com",
      password: overrides?.password ?? "StrongPass!123",
    };

    const registerRes = await request(app).post("/api/v1/auth/register").send(payload);
    expect(registerRes.status).toBe(201);

    const verificationToken = mockEmailProvider.getLastToken();
    const verifyRes = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ token: verificationToken });
    expect(verifyRes.status).toBe(200);

    return {
      ...payload,
      normalizedEmail: payload.email.trim().toLowerCase(),
      userId: registerRes.body.data.user.id as string,
      verificationToken,
    };
  }

  describe("Registration (POST /api/v1/auth/register)", () => {
    it("registers a user, hashes password with bcrypt, stores hashed verification token, and sends email", async () => {
      const response = await request(app).post("/api/v1/auth/register").send({
        firstName: "  Mahi ",
        lastName: " Tesfaye ",
        gender: "FEMALE",
        email: "  MAHI@Example.COM ",
        password: "StrongPass!123",
      });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toMatchObject({
        email: "mahi@example.com",
        firstName: "Mahi",
        lastName: "Tesfaye",
        gender: "FEMALE",
        role: "USER",
        isEmailVerified: false,
      });
      expect(response.body.data.user.passwordHash).toBeUndefined();

      const storedUsers = Array.from(mockStore.instance!.tables.users.values());
      expect(storedUsers).toHaveLength(1);
      expect(storedUsers[0]!.passwordHash).not.toBe("StrongPass!123");
      expect(await bcrypt.compare("StrongPass!123", storedUsers[0]!.passwordHash)).toBe(true);

      const rawToken = mockEmailProvider.getLastToken();
      const storedTokens = Array.from(mockStore.instance!.tables.emailVerificationTokens.values());
      expect(storedTokens).toHaveLength(1);
      expect(storedTokens[0]!.tokenHash).not.toBe(rawToken);
      expect(storedTokens[0]!.tokenHash).toBe(hashToken(rawToken));
    });

    it("rejects missing or non-F/M gender during registration with 400", async () => {
      const missingGender = await request(app).post("/api/v1/auth/register").send({
        firstName: "Mahi",
        lastName: "Tesfaye",
        email: "nogender@example.com",
        password: "StrongPass!123",
      });
      expect(missingGender.status).toBe(400);

      const otherGender = await request(app).post("/api/v1/auth/register").send({
        firstName: "Mahi",
        lastName: "Tesfaye",
        gender: "UNDISCLOSED",
        email: "othergender@example.com",
        password: "StrongPass!123",
      });
      expect(otherGender.status).toBe(400);
    });

    it("rejects invalid email addresses with 400", async () => {
      const response = await request(app).post("/api/v1/auth/register").send({
        firstName: "Mahi",
        lastName: "Tesfaye",
        gender: "FEMALE",
        email: "not-an-email",
        password: "StrongPass!123",
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("rejects weak passwords with 400", async () => {
      const response = await request(app).post("/api/v1/auth/register").send({
        firstName: "Mahi",
        lastName: "Tesfaye",
        gender: "FEMALE",
        email: "mahi@example.com",
        password: "weak",
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Validation failed");
    });

    it("rejects duplicate normalized email with 409", async () => {
      await request(app).post("/api/v1/auth/register").send({
        firstName: "Mahi",
        lastName: "Tesfaye",
        gender: "FEMALE",
        email: "mahi@example.com",
        password: "StrongPass!123",
      });

      const duplicate = await request(app).post("/api/v1/auth/register").send({
        firstName: "Other",
        lastName: "User",
        gender: "MALE",
        email: "MAHI@example.com",
        password: "StrongPass!123",
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.success).toBe(false);
    });
  });

  describe("Login (POST /api/v1/auth/login)", () => {
    it("logs in a verified active user, returns accessToken, and sets HTTP-only refresh + CSRF cookies", async () => {
      const user = await registerAndVerifyUser();

      const response = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(typeof response.body.data.accessToken).toBe("string");
      expect(response.body.data.user.email).toBe(user.normalizedEmail);
      expect(response.body.data.user.passwordHash).toBeUndefined();

      const { refreshToken, csrfToken } = extractSessionCookies(response);
      expect(refreshToken.length).toBeGreaterThan(20);
      expect(csrfToken.length).toBeGreaterThan(20);
      expect(response.body.data.csrfToken).toBe(csrfToken);

      const storedRefreshTokens = Array.from(mockStore.instance!.tables.refreshTokens.values());
      expect(storedRefreshTokens).toHaveLength(1);
      expect(storedRefreshTokens[0]!.tokenHash).toBe(hashToken(refreshToken));
      expect(storedRefreshTokens[0]!.tokenHash).not.toBe(refreshToken);
    });

    it("rejects incorrect password with generic 401 message", async () => {
      const user = await registerAndVerifyUser();

      const response = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: "WrongPassword!99",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid email or password");
    });

    it("rejects unknown email with the same generic 401 message", async () => {
      const response = await request(app).post("/api/v1/auth/login").send({
        email: "unknown@example.com",
        password: "StrongPass!123",
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe("Invalid email or password");
    });

    it("rejects unverified account when REQUIRE_EMAIL_VERIFICATION is enabled", async () => {
      await request(app).post("/api/v1/auth/register").send({
        firstName: "Unverified",
        lastName: "User",
        gender: "MALE",
        email: "unverified@example.com",
        password: "StrongPass!123",
      });

      const response = await request(app).post("/api/v1/auth/login").send({
        email: "unverified@example.com",
        password: "StrongPass!123",
      });

      expect(response.status).toBe(403);
      expect(response.body.message).toMatch(/verify your email/i);
    });

    it("rejects inactive account with 403", async () => {
      const user = await registerAndVerifyUser();
      const stored = mockStore.instance!.tables.users.get(user.userId)!;
      stored.isActive = false;

      const response = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });

      expect(response.status).toBe(403);
      expect(response.body.message).toMatch(/deactivated/i);
    });
  });

  describe("JWT Access Tokens & Auth Middleware", () => {
    it("accepts a valid access token on protected routes", async () => {
      const user = await registerAndVerifyUser();
      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });

      const meRes = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${loginRes.body.data.accessToken}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.id).toBe(user.userId);
    });

    it("rejects missing, malformed, invalid-signature, and expired JWT tokens", async () => {
      const user = await registerAndVerifyUser();

      const missingRes = await request(app).get("/api/v1/users/me");
      expect(missingRes.status).toBe(401);

      const malformedRes = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", "Bearer not-a-jwt");
      expect(malformedRes.status).toBe(401);

      const wrongSigToken = jwt.sign(
        { role: "USER", type: "access" },
        "wrong-secret-key-that-is-32-chars-minimum",
        { subject: user.userId, expiresIn: "15m", algorithm: "HS256" },
      );
      const wrongSigRes = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${wrongSigToken}`);
      expect(wrongSigRes.status).toBe(401);

      const expiredToken = jwt.sign({ role: "USER", type: "access" }, env.JWT_ACCESS_SECRET, {
        subject: user.userId,
        expiresIn: "-10s",
        algorithm: "HS256",
      });
      const expiredRes = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.message).toMatch(/expired/i);
    });
  });

  describe("Refresh Token Rotation, Reuse Detection, CSRF & Logout", () => {
    it("rotates refresh token on valid refresh and rejects missing CSRF token", async () => {
      const user = await registerAndVerifyUser();
      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });

      const session1 = extractSessionCookies(loginRes);

      const missingCsrf = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", session1.cookieHeader);
      expect(missingCsrf.status).toBe(403);

      const badOrigin = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", "https://evil.example.com")
        .set("Cookie", session1.cookieHeader)
        .set("X-CSRF-Token", session1.csrfToken);
      expect(badOrigin.status).toBe(403);

      const refreshRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", env.FRONTEND_URL)
        .set("Cookie", session1.cookieHeader)
        .set("X-CSRF-Token", session1.csrfToken);

      expect(refreshRes.status).toBe(200);
      expect(typeof refreshRes.body.data.accessToken).toBe("string");

      const session2 = extractSessionCookies(refreshRes);
      expect(session2.refreshToken).not.toBe(session1.refreshToken);
      expect(refreshRes.body.data.csrfToken).toBe(session2.csrfToken);
      expect(session2.csrfToken).not.toBe(session1.csrfToken);

      // Old token must be revoked, new token active
      const oldRecord = Array.from(mockStore.instance!.tables.refreshTokens.values()).find(
        (t) => t.tokenHash === hashToken(session1.refreshToken),
      );
      const newRecord = Array.from(mockStore.instance!.tables.refreshTokens.values()).find(
        (t) => t.tokenHash === hashToken(session2.refreshToken),
      );
      expect(oldRecord?.revokedAt).not.toBeNull();
      expect(newRecord?.revokedAt).toBeNull();
    });

    it("detects reuse of a rotated/revoked refresh token and revokes all user sessions", async () => {
      const user = await registerAndVerifyUser();
      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });
      const session1 = extractSessionCookies(loginRes);

      const refreshRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", session1.cookieHeader)
        .set("X-CSRF-Token", session1.csrfToken);
      expect(refreshRes.status).toBe(200);
      const session2 = extractSessionCookies(refreshRes);

      // Replay old token (session1)
      const replayRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", session1.cookieHeader)
        .set("X-CSRF-Token", session1.csrfToken);
      expect(replayRes.status).toBe(401);

      // Subsequent attempt using session2 must ALSO fail because reuse detection revoked all tokens
      const afterReuseRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", session2.cookieHeader)
        .set("X-CSRF-Token", session2.csrfToken);
      expect(afterReuseRes.status).toBe(401);
    });

    it("rejects expired refresh tokens", async () => {
      const user = await registerAndVerifyUser();
      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });
      const session = extractSessionCookies(loginRes);

      const stored = Array.from(mockStore.instance!.tables.refreshTokens.values())[0]!;
      stored.expiresAt = new Date(Date.now() - 1000);

      const refreshRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", session.cookieHeader)
        .set("X-CSRF-Token", session.csrfToken);
      expect(refreshRes.status).toBe(401);
      expect(refreshRes.body.message).toMatch(/expired/i);
    });

    it("revokes refresh token on logout and revokes all tokens on logout-all", async () => {
      const user = await registerAndVerifyUser();
      const login1 = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });
      const login2 = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });
      const s1 = extractSessionCookies(login1);
      const s2 = extractSessionCookies(login2);

      const logoutRes = await request(app)
        .post("/api/v1/auth/logout")
        .set("Cookie", s1.cookieHeader)
        .set("X-CSRF-Token", s1.csrfToken);
      expect(logoutRes.status).toBe(200);

      const refreshAfterLogout = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", s1.cookieHeader)
        .set("X-CSRF-Token", s1.csrfToken);
      expect(refreshAfterLogout.status).toBe(401);

      const logoutAllRes = await request(app)
        .post("/api/v1/auth/logout-all")
        .set("Authorization", `Bearer ${login2.body.data.accessToken}`);
      expect(logoutAllRes.status).toBe(200);

      const refreshAfterLogoutAll = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", s2.cookieHeader)
        .set("X-CSRF-Token", s2.csrfToken);
      expect(refreshAfterLogoutAll.status).toBe(401);
    });
  });

  describe("Email Verification & Resend Verification", () => {
    it("verifies email once and rejects reused, invalid, or expired verification tokens", async () => {
      const user = await registerAndVerifyUser();

      // Reused token fails
      const reusedRes = await request(app)
        .post("/api/v1/auth/verify-email")
        .send({ token: user.verificationToken });
      expect(reusedRes.status).toBe(400);

      // Invalid token fails
      const invalidRes = await request(app)
        .post("/api/v1/auth/verify-email")
        .send({ token: "a".repeat(64) });
      expect(invalidRes.status).toBe(400);

      // Register second user and expire its token
      await request(app).post("/api/v1/auth/register").send({
        firstName: "Meazi",
        lastName: "Abebe",
        gender: "FEMALE",
        email: "meazi@example.com",
        password: "StrongPass!123",
      });
      const expiredRawToken = mockEmailProvider.getLastToken();
      const tokenRow = Array.from(mockStore.instance!.tables.emailVerificationTokens.values()).find(
        (t) => t.tokenHash === hashToken(expiredRawToken),
      )!;
      tokenRow.expiresAt = new Date(Date.now() - 1000);

      const expiredRes = await request(app)
        .post("/api/v1/auth/verify-email")
        .send({ token: expiredRawToken });
      expect(expiredRes.status).toBe(400);
      expect(expiredRes.body.message).toMatch(/expired/i);

      // Resend verification invalidates old tokens and sends a new working token
      const resendRes = await request(app)
        .post("/api/v1/auth/resend-verification")
        .send({ email: "meazi@example.com" });
      expect(resendRes.status).toBe(200);

      const freshToken = mockEmailProvider.getLastToken();
      expect(freshToken).not.toBe(expiredRawToken);

      const verifyFreshRes = await request(app)
        .post("/api/v1/auth/verify-email")
        .send({ token: freshToken });
      expect(verifyFreshRes.status).toBe(200);
    });

    it("returns generic 200 on resend-verification for unknown emails (anti-enumeration)", async () => {
      const response = await request(app)
        .post("/api/v1/auth/resend-verification")
        .send({ email: "nonexistent@example.com" });

      expect(response.status).toBe(200);
      expect(mockEmailProvider.sentMessages).toHaveLength(0);
    });
  });

  describe("Forgot Password & Reset Password", () => {
    it("returns generic 200 for unknown emails without sending email", async () => {
      const response = await request(app)
        .post("/api/v1/auth/forgot-password")
        .send({ email: "unknown@example.com" });

      expect(response.status).toBe(200);
      expect(mockEmailProvider.sentMessages).toHaveLength(0);
    });

    it("resets password, marks token used, and revokes all active refresh tokens", async () => {
      const user = await registerAndVerifyUser();
      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });
      const session = extractSessionCookies(loginRes);

      const forgotRes = await request(app)
        .post("/api/v1/auth/forgot-password")
        .send({ email: user.email });
      expect(forgotRes.status).toBe(200);

      const resetToken = mockEmailProvider.getLastToken();

      const resetRes = await request(app).post("/api/v1/auth/reset-password").send({
        token: resetToken,
        password: "NewStrongPass!456",
      });
      expect(resetRes.status).toBe(200);

      // Reused reset token fails
      const reuseRes = await request(app).post("/api/v1/auth/reset-password").send({
        token: resetToken,
        password: "AnotherStrongPass!789",
      });
      expect(reuseRes.status).toBe(400);

      // Existing refresh token was revoked
      const refreshAfterReset = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", session.cookieHeader)
        .set("X-CSRF-Token", session.csrfToken);
      expect(refreshAfterReset.status).toBe(401);

      // Old password fails, new password succeeds
      const oldLogin = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: user.password,
      });
      expect(oldLogin.status).toBe(401);

      const newLogin = await request(app).post("/api/v1/auth/login").send({
        email: user.email,
        password: "NewStrongPass!456",
      });
      expect(newLogin.status).toBe(200);
    });

    it("rejects invalid and expired password reset tokens", async () => {
      const user = await registerAndVerifyUser();

      const invalidRes = await request(app)
        .post("/api/v1/auth/reset-password")
        .send({ token: "b".repeat(64), password: "NewStrongPass!456" });
      expect(invalidRes.status).toBe(400);

      await request(app).post("/api/v1/auth/forgot-password").send({ email: user.email });
      const resetToken = mockEmailProvider.getLastToken();

      const row = Array.from(mockStore.instance!.tables.passwordResetTokens.values()).find(
        (t) => t.tokenHash === hashToken(resetToken),
      )!;
      row.expiresAt = new Date(Date.now() - 1000);

      const expiredRes = await request(app)
        .post("/api/v1/auth/reset-password")
        .send({ token: resetToken, password: "NewStrongPass!456" });
      expect(expiredRes.status).toBe(400);
      expect(expiredRes.body.message).toMatch(/expired/i);
    });
  });

  describe("Rate limiting middleware", () => {
    it("returns 429 with standardized error format when rate limit is exceeded", async () => {
      const limitedApp = express();
      limitedApp.use(
        "/limited",
        createAuthRateLimiter({ windowMs: 60_000, limit: 2, skipInTest: false }),
        (_req, res) => {
          res.json({ ok: true });
        },
      );

      expect((await request(limitedApp).post("/limited")).status).toBe(200);
      expect((await request(limitedApp).post("/limited")).status).toBe(200);

      const third = await request(limitedApp).post("/limited");
      expect(third.status).toBe(429);
      expect(third.body).toEqual({
        success: false,
        message: "Too many requests, please try again later",
        errors: [],
      });
    });
  });

  describe("Brevo HTTPS Email Provider", () => {
    it("requires BREVO_API_KEY when EMAIL_PROVIDER is brevo", () => {
      expect(() =>
        parseEnv({
          NODE_ENV: "development",
          PORT: "5000",
          DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
          DIRECT_URL: "postgresql://user:pass@localhost:5432/db",
          FRONTEND_URL: "http://localhost:5173",
          JWT_ACCESS_SECRET: "a".repeat(32),
          EMAIL_PROVIDER: "brevo",
        }),
      ).toThrow(/BREVO_API_KEY/);
    });

    it("sends email via Brevo HTTPS API and throws 502 on non-OK response", async () => {
      vi.spyOn(env, "EMAIL_FROM", "get").mockReturnValue("Secret Santa <sender@example.com>");

      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ messageId: "<brevo-123>" }), { status: 201 }),
        )
        .mockResolvedValueOnce(new Response(JSON.stringify({ message: "error" }), { status: 401 }));

      const brevoProvider = new BrevoEmailProvider("xkeysib-test-key");
      const okResult = await brevoProvider.send({
        to: "recipient@example.com",
        subject: "Verify",
        text: "Hello",
        html: "<p>Hello</p>",
        template: "email_verification",
      });

      expect(okResult).toEqual({
        delivered: true,
        provider: "brevo",
        messageId: "<brevo-123>",
      });
      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.brevo.com/v3/smtp/email",
        expect.objectContaining({
          method: "POST",
        }),
      );

      await expect(
        brevoProvider.send({
          to: "recipient@example.com",
          subject: "Verify",
          text: "Hello",
          html: "<p>Hello</p>",
          template: "email_verification",
        }),
      ).rejects.toThrow("Unable to send email at this time");
    });

    it("renders Secret Santa branded verification and reset emails with escaped HTML", async () => {
      await emailService.sendVerificationEmail({
        to: "santa@example.com",
        firstName: "<Mahi>",
        token: "abcd1234abcd1234",
        expiresInHours: 24,
      });

      const verifyMsg = mockEmailProvider.sentMessages.at(-1)!;
      expect(verifyMsg.html).toContain("#922F3E");
      expect(verifyMsg.html).toContain("#315C49");
      expect(verifyMsg.html).toContain("#F6F2EA");
      expect(verifyMsg.html).toContain("Secret&nbsp;Santa");
      expect(verifyMsg.html).toContain("http://localhost:5173/email-logo.png");
      expect(verifyMsg.html).toContain("&lt;Mahi&gt;");
      expect(verifyMsg.html).not.toContain("<Mahi>");
      expect(verifyMsg.html).toContain("/verify-email?token=abcd1234abcd1234");

      await emailService.sendPasswordResetEmail({
        to: "santa@example.com",
        firstName: "Mahi",
        token: "ef567890ef567890",
        expiresInMinutes: 60,
      });

      const resetMsg = mockEmailProvider.sentMessages.at(-1)!;
      expect(resetMsg.html).toContain("#315C49");
      expect(resetMsg.html).toContain("/reset-password?token=ef567890ef567890");
    });
  });

  describe("Phase 6 — Authentication Security Hardening", () => {
    async function registerVerifyAndLogin(email: string, firstName: string) {
      await request(app).post("/api/v1/auth/register").send({
        firstName,
        lastName: "Tester",
        gender: "FEMALE",
        email,
        password: "StrongPassword!123",
      });
      const verifyMsg = mockEmailProvider.sentMessages.at(-1)!;
      const verifyToken = verifyMsg.text.match(/token=([a-f0-9]+)/)?.[1] ?? "";
      await request(app).post("/api/v1/auth/verify-email").send({ token: verifyToken });
      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email,
        password: "StrongPassword!123",
      });
      return {
        loginRes,
        accessToken: loginRes.body.data.accessToken as string,
        cookies: extractSessionCookies(loginRes),
      };
    }

    it("rejects unsigned alg:none and tampered-payload JWTs on protected endpoints", async () => {
      const { loginRes } = await registerVerifyAndLogin("alg-none@example.com", "Alg");
      const userId = loginRes.body.data.user.id as string;

      const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
      const payload = Buffer.from(
        JSON.stringify({ sub: userId, role: "ADMIN", exp: Math.floor(Date.now() / 1000) + 3600 }),
      ).toString("base64url");
      const unsignedJwt = `${header}.${payload}.`;

      const unsignedRes = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${unsignedJwt}`);
      expect(unsignedRes.status).toBe(401);

      const realToken = loginRes.body.data.accessToken as string;
      const [h, , sig] = realToken.split(".");
      const forgedPayload = Buffer.from(
        JSON.stringify({ sub: userId, role: "ADMIN", exp: Math.floor(Date.now() / 1000) + 3600 }),
      ).toString("base64url");
      const tamperedRes = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${h}.${forgedPayload}.${sig}`);
      expect(tamperedRes.status).toBe(401);
    });

    it("enforces Origin/Referer and double-submit CSRF checks on refresh and logout", async () => {
      const { cookies } = await registerVerifyAndLogin("csrf-sec@example.com", "Csrf");

      const badOriginRefresh = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", "https://evil.example.com")
        .set("Cookie", cookies.cookieHeader)
        .set("X-CSRF-Token", cookies.csrfToken);
      expect(badOriginRefresh.status).toBe(403);
      expect(badOriginRefresh.body.message).toMatch(/origin/i);

      const badRefererRefresh = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Referer", "https://evil.example.com/phish")
        .set("Cookie", cookies.cookieHeader)
        .set("X-CSRF-Token", cookies.csrfToken);
      expect(badRefererRefresh.status).toBe(403);
      expect(badRefererRefresh.body.message).toMatch(/referer/i);

      const mismatchedCsrfLogout = await request(app)
        .post("/api/v1/auth/logout")
        .set("Cookie", cookies.cookieHeader)
        .set("X-CSRF-Token", "tampered-csrf-value");
      expect(mismatchedCsrfLogout.status).toBe(403);
      expect(mismatchedCsrfLogout.body.message).toMatch(/csrf/i);
    });

    it("sets HttpOnly refresh cookie and path=/ readable csrf_token without leaking hashes in JSON", async () => {
      const regRes = await request(app).post("/api/v1/auth/register").send({
        firstName: "Secret",
        lastName: "Check",
        gender: "MALE",
        email: "cookie-flags@example.com",
        password: "StrongPassword!123",
      });
      expect(JSON.stringify(regRes.body)).not.toContain("passwordHash");
      expect(JSON.stringify(regRes.body)).not.toContain("tokenHash");

      const verifyMsg = mockEmailProvider.sentMessages.at(-1)!;
      const verifyToken = verifyMsg.text.match(/token=([a-f0-9]+)/)?.[1] ?? "";
      await request(app).post("/api/v1/auth/verify-email").send({ token: verifyToken });

      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email: "cookie-flags@example.com",
        password: "StrongPassword!123",
      });
      const setCookies = (loginRes.headers["set-cookie"] ?? []) as string[];
      const refreshCookie = setCookies.find((c) => c.startsWith("refresh_token=")) ?? "";
      const csrfCookie = setCookies.find((c) => c.startsWith("csrf_token=")) ?? "";

      expect(refreshCookie).toContain("HttpOnly");
      expect(refreshCookie).toContain("Path=/api/v1/auth");
      expect(csrfCookie).not.toContain("HttpOnly");
      expect(csrfCookie).toContain("Path=/");
      expect(loginRes.body.data.refreshToken).toBeUndefined();
      expect(JSON.stringify(loginRes.body)).not.toContain("passwordHash");
    });

    it("rejects privileged mass-assignment fields during registration and isolates logout-all per user", async () => {
      const massAssignRes = await request(app).post("/api/v1/auth/register").send({
        firstName: "Attacker",
        lastName: "User",
        gender: "MALE",
        email: "mass-assign@example.com",
        password: "StrongPassword!123",
        role: "ADMIN",
        isEmailVerified: true,
      });
      expect(massAssignRes.status).toBe(400);

      const userA = await registerVerifyAndLogin("iso-a@example.com", "UserA");
      const userB = await registerVerifyAndLogin("iso-b@example.com", "UserB");

      const logoutAllA = await request(app)
        .post("/api/v1/auth/logout-all")
        .set("Authorization", `Bearer ${userA.accessToken}`);
      expect(logoutAllA.status).toBe(200);

      // User A's refresh token is revoked, while User B's refresh token remains valid
      const refreshA = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", userA.cookies.cookieHeader)
        .set("X-CSRF-Token", userA.cookies.csrfToken);
      expect(refreshA.status).toBe(401);

      const refreshB = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", userB.cookies.cookieHeader)
        .set("X-CSRF-Token", userB.cookies.csrfToken);
      expect(refreshB.status).toBe(200);
    });
  });
});
