import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authenticate, authorize } from "../src/middleware/auth.middleware.js";
import { errorHandler } from "../src/middleware/error.middleware.js";
import {
  emailService,
  type EmailDeliveryResult,
  type EmailMessage,
  type EmailProvider,
} from "../src/services/email.service.js";
import { hashToken } from "../src/utils/crypto.js";
import type { createInMemoryPrismaStore } from "./helpers/mock-prisma.js";

const mockStore = vi.hoisted(() => ({
  instance: null as ReturnType<typeof createInMemoryPrismaStore> | null,
}));

const mockCloudinary = vi.hoisted(() => ({
  uploadAvatarImage: vi.fn(),
}));

vi.mock("../src/services/cloudinary.service.js", () => ({
  uploadAvatarImage: mockCloudinary.uploadAvatarImage,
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
  public lastToken = "";

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    const match = message.text.match(/token=([a-f0-9]+)/i);
    if (match?.[1]) {
      this.lastToken = decodeURIComponent(match[1]);
    }
    return { delivered: true, provider: "smtp", messageId: "mock-user-test" };
  }
}

describe("Phase 2 — User Profile & Authorization", () => {
  let provider: CapturingEmailProvider;

  beforeEach(() => {
    mockStore.instance?.reset();
    provider = new CapturingEmailProvider();
    emailService.setProvider(provider);
    mockCloudinary.uploadAvatarImage.mockReset();
    mockCloudinary.uploadAvatarImage.mockResolvedValue({
      url: "https://res.cloudinary.com/demo/image/upload/v1/secret-santa/avatars/user-test.jpg",
      publicId: "secret-santa/avatars/user-test",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function createAuthenticatedUser() {
    const registerRes = await request(app).post("/api/v1/auth/register").send({
      firstName: "Keri",
      lastName: "Bekele",
      gender: "MALE",
      email: "keri@example.com",
      password: "StrongPass!123",
    });
    expect(registerRes.status).toBe(201);

    await request(app).post("/api/v1/auth/verify-email").send({ token: provider.lastToken });

    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "keri@example.com",
      password: "StrongPass!123",
    });
    expect(loginRes.status).toBe(200);

    return {
      userId: registerRes.body.data.user.id as string,
      accessToken: loginRes.body.data.accessToken as string,
      cookies: loginRes.headers["set-cookie"],
    };
  }

  describe("GET /api/v1/users/me", () => {
    it("returns the authenticated user profile without sensitive fields", async () => {
      const { accessToken, userId } = await createAuthenticatedUser();

      const res = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toMatchObject({
        id: userId,
        email: "keri@example.com",
        firstName: "Keri",
        lastName: "Bekele",
        profilePicture: null,
        role: "USER",
        isEmailVerified: true,
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(typeof res.body.data.user.createdAt).toBe("string");
    });

    it("rejects unauthenticated requests and deactivated users", async () => {
      const unauth = await request(app).get("/api/v1/users/me");
      expect(unauth.status).toBe(401);

      const { accessToken, userId } = await createAuthenticatedUser();
      mockStore.instance!.tables.users.get(userId)!.isActive = false;

      const deactivated = await request(app)
        .get("/api/v1/users/me")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(deactivated.status).toBe(401);
    });
  });

  describe("PATCH /api/v1/users/me", () => {
    it("updates allowed profile fields (firstName, lastName, profilePicture)", async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .patch("/api/v1/users/me")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          firstName: "Kerim",
          profilePicture: "https://cdn.example.com/avatar.png",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.user).toMatchObject({
        firstName: "Kerim",
        lastName: "Bekele",
        profilePicture: "https://cdn.example.com/avatar.png",
      });
    });

    it("prevents modification of protected fields (role, isEmailVerified, isActive, passwordHash, id, email)", async () => {
      const { accessToken } = await createAuthenticatedUser();

      for (const protectedPayload of [
        { role: "ADMIN" },
        { isEmailVerified: false },
        { isActive: false },
        { passwordHash: "injected" },
        { id: "00000000-0000-0000-0000-000000000000" },
        { email: "attacker@example.com" },
      ]) {
        const res = await request(app)
          .patch("/api/v1/users/me")
          .set("Authorization", `Bearer ${accessToken}`)
          .send(protectedPayload);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
    });

    it("rejects invalid or non-http profilePicture URLs", async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .patch("/api/v1/users/me")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({ profilePicture: "javascript:alert(1)" });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/v1/users/me/avatar", () => {
    it("uploads a profile picture to Cloudinary and persists the returned URL", async () => {
      const { accessToken, userId } = await createAuthenticatedUser();
      const imageBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

      const res = await request(app)
        .post("/api/v1/users/me/avatar")
        .set("Authorization", `Bearer ${accessToken}`)
        .attach("avatar", imageBuffer, {
          filename: "avatar.jpg",
          contentType: "image/jpeg",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.profilePicture).toBe(
        "https://res.cloudinary.com/demo/image/upload/v1/secret-santa/avatars/user-test.jpg",
      );
      expect(mockCloudinary.uploadAvatarImage).toHaveBeenCalledTimes(1);
      expect(mockCloudinary.uploadAvatarImage).toHaveBeenCalledWith(imageBuffer, userId);
      expect(mockStore.instance!.tables.users.get(userId)!.profilePicture).toBe(
        "https://res.cloudinary.com/demo/image/upload/v1/secret-santa/avatars/user-test.jpg",
      );
    });

    it("rejects unauthenticated uploads", async () => {
      const res = await request(app)
        .post("/api/v1/users/me/avatar")
        .attach("avatar", Buffer.from([0xff, 0xd8, 0xff]), {
          filename: "avatar.jpg",
          contentType: "image/jpeg",
        });

      expect(res.status).toBe(401);
      expect(mockCloudinary.uploadAvatarImage).not.toHaveBeenCalled();
    });

    it("rejects missing, unsupported, and oversized files", async () => {
      const { accessToken } = await createAuthenticatedUser();

      const missing = await request(app)
        .post("/api/v1/users/me/avatar")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(missing.status).toBe(400);
      expect(missing.body.message).toMatch(/choose an image file/i);

      const unsupported = await request(app)
        .post("/api/v1/users/me/avatar")
        .set("Authorization", `Bearer ${accessToken}`)
        .attach("avatar", Buffer.from("not an image"), {
          filename: "avatar.txt",
          contentType: "text/plain",
        });
      expect(unsupported.status).toBe(400);
      expect(unsupported.body.message).toMatch(/PNG, JPG, or WebP/i);

      const oversized = await request(app)
        .post("/api/v1/users/me/avatar")
        .set("Authorization", `Bearer ${accessToken}`)
        .attach("avatar", Buffer.alloc(2 * 1024 * 1024 + 1), {
          filename: "huge.png",
          contentType: "image/png",
        });
      expect(oversized.status).toBe(400);
      expect(oversized.body.message).toMatch(/2 MB or smaller/i);

      expect(mockCloudinary.uploadAvatarImage).not.toHaveBeenCalled();
    });

    it("returns 503 when Cloudinary is not configured", async () => {
      const { accessToken } = await createAuthenticatedUser();
      const { AppError } = await import("../src/utils/app-error.js");
      mockCloudinary.uploadAvatarImage.mockRejectedValueOnce(
        new AppError("Profile picture uploads are not configured on the server.", 503),
      );

      const res = await request(app)
        .post("/api/v1/users/me/avatar")
        .set("Authorization", `Bearer ${accessToken}`)
        .attach("avatar", Buffer.from([0xff, 0xd8, 0xff]), {
          filename: "avatar.jpg",
          contentType: "image/jpeg",
        });

      expect(res.status).toBe(503);
      expect(res.body.message).toMatch(/not configured/i);
    });
  });

  describe("PATCH /api/v1/users/me/password", () => {
    it("changes password when currentPassword matches and revokes active refresh tokens", async () => {
      const { accessToken, cookies } = await createAuthenticatedUser();

      const rawCookie = Array.isArray(cookies) ? cookies : [cookies];
      let refreshToken = "";
      let csrfToken = "";
      for (const c of rawCookie) {
        const [kv] = String(c).split(";");
        if (!kv) continue;
        const [k, v] = kv.split("=");
        if (k === "refresh_token" && v) refreshToken = v;
        if (k === "csrf_token" && v) csrfToken = v;
      }

      const changeRes = await request(app)
        .patch("/api/v1/users/me/password")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          currentPassword: "StrongPass!123",
          newPassword: "UpdatedPass!789",
        });

      expect(changeRes.status).toBe(200);

      // Verify existing refresh token was revoked in DB
      const tokenRow = Array.from(mockStore.instance!.tables.refreshTokens.values()).find(
        (t) => t.tokenHash === hashToken(refreshToken),
      );
      expect(tokenRow?.revokedAt).not.toBeNull();

      // Refresh attempt using old cookie fails
      const refreshRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", `refresh_token=${refreshToken}; csrf_token=${csrfToken}`)
        .set("X-CSRF-Token", csrfToken);
      expect(refreshRes.status).toBe(401);

      // Login with new password succeeds
      const loginRes = await request(app).post("/api/v1/auth/login").send({
        email: "keri@example.com",
        password: "UpdatedPass!789",
      });
      expect(loginRes.status).toBe(200);
    });

    it("rejects incorrect currentPassword with 401", async () => {
      const { accessToken } = await createAuthenticatedUser();

      const res = await request(app)
        .patch("/api/v1/users/me/password")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          currentPassword: "WrongPassword!1",
          newPassword: "UpdatedPass!789",
        });

      expect(res.status).toBe(401);
    });
  });

  describe("Role Authorization Middleware", () => {
    it("enforces role checks via authorize(...roles)", async () => {
      const { accessToken, userId } = await createAuthenticatedUser();

      const roleApp = express();
      roleApp.get("/admin-only", authenticate, authorize("ADMIN"), (_req, res) => {
        res.json({ ok: true });
      });
      roleApp.use(errorHandler);

      const denied = await request(roleApp)
        .get("/admin-only")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(denied.status).toBe(403);

      mockStore.instance!.tables.users.get(userId)!.role = "ADMIN";

      const allowed = await request(roleApp)
        .get("/admin-only")
        .set("Authorization", `Bearer ${accessToken}`);
      expect(allowed.status).toBe(200);
    });
  });
});
