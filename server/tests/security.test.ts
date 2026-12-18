import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { createInMemoryPrismaStore } from "./helpers/mock-prisma.js";
import { signAccessToken } from "../src/utils/jwt.js";
import { createAuthRateLimiter } from "../src/middleware/rate-limit.middleware.js";
import path from "node:path";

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

const FIXTURES = path.resolve("tests/fixtures");

// ── Helpers ───────────────────────────────────────────────────────────────────

function createUser(overrides: Record<string, unknown> = {}) {
  const id = crypto.randomUUID();
  const user = {
    id,
    email: `user-${id}@test.com`,
    passwordHash: "hash",
    firstName: "Test",
    lastName: "User",
    profilePicture: null,
    role: "USER" as const,
    isEmailVerified: true,
    isActive: true,
    registrationPaymentStatus: "NOT_REQUIRED" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  mockStore.instance!.tables.users.set(id, user);
  return user;
}

function tokenFor(userId: string) {
  return signAccessToken(userId, "USER");
}

async function createGroup(token: string, name = "Security Test Group") {
  const res = await request(app)
    .post("/api/v1/groups")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name,
      visibility: "PRIVATE",
      registrationDeadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      drawDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      revealDate: new Date(Date.now() + 21 * 86400000).toISOString(),
    });
  return res.body.data.id as string;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockStore.instance?.reset();
});

afterEach(() => {
  vi.clearAllMocks();
});

// ── IDOR — Cross-user access ──────────────────────────────────────────────────

describe("IDOR — Cross-user group access", () => {
  it("User B GET private group of User A → 404 (existence hidden)", async () => {
    const userA = createUser();
    const userB = createUser();
    const tokenA = tokenFor(userA.id);
    const tokenB = tokenFor(userB.id);
    const groupId = await createGroup(tokenA);

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(res.status).toBe(404);
    // Must not say "forbidden" or reveal group existence
    expect(res.body.message).not.toMatch(/forbidden/i);
  });

  it("User B PATCH group of User A → 403", async () => {
    const userA = createUser();
    const userB = createUser();
    const tokenA = tokenFor(userA.id);
    const tokenB = tokenFor(userB.id);
    const groupId = await createGroup(tokenA);

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ name: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("User B GET participants of User A's group → 403", async () => {
    const userA = createUser();
    const userB = createUser();
    const tokenA = tokenFor(userA.id);
    const tokenB = tokenFor(userB.id);
    const groupId = await createGroup(tokenA);

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(res.status).toBe(403);
  });

  it("Participant ID from Group A used in Group B URL → 404", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId1 = await createGroup(token, "Group One");
    const groupId2 = await createGroup(token, "Group Two");

    // Add participant to group1
    const added = await request(app)
      .post(`/api/v1/groups/${groupId1}/participants`)
      .set("Authorization", `Bearer ${token}`)
      .send({ firstName: "Sara", lastName: "T", email: "sara@test.com", gender: "FEMALE" });
    const participantId = added.body.data.id as string;

    // Try to update it via group2 URL
    const res = await request(app)
      .patch(`/api/v1/groups/${groupId2}/participants/${participantId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ registrationStatus: "REGISTERED" });

    expect(res.status).toBe(404);
  });
});

// ── Authorization sweep ───────────────────────────────────────────────────────

describe("Authorization — no token returns 401", () => {
  it("POST /groups → 401", async () => {
    const res = await request(app).post("/api/v1/groups").send({ name: "Test" });
    expect(res.status).toBe(401);
  });

  it("GET /groups → 401", async () => {
    const res = await request(app).get("/api/v1/groups");
    expect(res.status).toBe(401);
  });

  it("POST /groups/:id/participants → 401", async () => {
    const res = await request(app)
      .post(`/api/v1/groups/${crypto.randomUUID()}/participants`)
      .send({ firstName: "X", lastName: "Y", email: "x@y.com", gender: "MALE" });
    expect(res.status).toBe(401);
  });

  it("POST /groups/:id/invitations → 401", async () => {
    const res = await request(app)
      .post(`/api/v1/groups/${crypto.randomUUID()}/invitations`)
      .send({});
    expect(res.status).toBe(401);
  });

  it("DELETE /groups/:id/participants/:pid → 401", async () => {
    const res = await request(app).delete(
      `/api/v1/groups/${crypto.randomUUID()}/participants/${crypto.randomUUID()}`,
    );
    expect(res.status).toBe(401);
  });
});

describe("Authorization — MEMBER cannot perform admin-only actions", () => {
  it("MEMBER cannot create invitation", async () => {
    const owner = createUser();
    const member = createUser();
    const ownerToken = tokenFor(owner.id);
    const memberToken = tokenFor(member.id);
    const groupId = await createGroup(ownerToken);

    mockStore.instance!.tables.groupMemberships.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      groupId,
      userId: member.id,
      role: "MEMBER",
      joinedAt: new Date(),
    });

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/invitations`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ expiresInDays: 7 });

    expect(res.status).toBe(403);
  });

  it("MEMBER cannot remove participant", async () => {
    const owner = createUser();
    const member = createUser();
    const ownerToken = tokenFor(owner.id);
    const memberToken = tokenFor(member.id);
    const groupId = await createGroup(ownerToken);

    mockStore.instance!.tables.groupMemberships.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      groupId,
      userId: member.id,
      role: "MEMBER",
      joinedAt: new Date(),
    });

    const added = await request(app)
      .post(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ firstName: "X", lastName: "Y", email: "x@test.com", gender: "MALE" });
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId}/participants/${participantId}`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(403);
  });

  it("MEMBER cannot update paymentStatus", async () => {
    const owner = createUser();
    const member = createUser();
    const ownerToken = tokenFor(owner.id);
    const memberToken = tokenFor(member.id);
    const groupId = await createGroup(ownerToken);

    mockStore.instance!.tables.groupMemberships.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      groupId,
      userId: member.id,
      role: "MEMBER",
      joinedAt: new Date(),
    });

    const added = await request(app)
      .post(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ firstName: "X", lastName: "Y", email: "x2@test.com", gender: "MALE" });
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}/participants/${participantId}`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ paymentStatus: "PAID" });

    expect(res.status).toBe(403);
  });
});

// ── Input validation ──────────────────────────────────────────────────────────

describe("Input validation — boundary and injection", () => {
  it("Group name of 5000 chars → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const res = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "X".repeat(5000) });

    expect(res.status).toBe(400);
  });

  it("Participant invalid email → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${token}`)
      .send({ firstName: "X", lastName: "Y", email: "not-an-email", gender: "MALE" });

    expect(res.status).toBe(400);
  });

  it("Participant invalid gender value → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${token}`)
      .send({ firstName: "X", lastName: "Y", email: "x@test.com", gender: "ALIEN" });

    expect(res.status).toBe(400);
  });

  it("SQL injection string in firstName is stored verbatim (not executed)", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const injection = "'; DROP TABLE participants; --";

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${token}`)
      .send({ firstName: injection, lastName: "Safe", email: "safe@test.com", gender: "MALE" });

    // Should succeed — Prisma parameterizes all queries
    expect(res.status).toBe(201);
    // The stored value must equal the raw string
    const p = Array.from(mockStore.instance!.tables.participants.values()).find(
      (p) => p.email === "safe@test.com",
    );
    expect(p?.firstName).toBe(injection);
  });

  it("Negative budget → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const res = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Bad Budget", budget: -100 });

    expect(res.status).toBe(400);
  });

  it("drawDate before registrationDeadline → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const now = Date.now();

    const res = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Bad Dates",
        registrationDeadline: new Date(now + 14 * 86400000).toISOString(),
        drawDate: new Date(now + 7 * 86400000).toISOString(),
        revealDate: new Date(now + 21 * 86400000).toISOString(),
      });

    expect(res.status).toBe(400);
  });
});

// ── File upload security ──────────────────────────────────────────────────────

describe("File upload security", () => {
  it("Wrong MIME type file → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-wrong-type.txt"));

    expect(res.status).toBe(400);
  });

  it("No file attached → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it("Oversized file (> 5 MB) → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const hugeBuffer = Buffer.alloc(5 * 1024 * 1024 + 64, "a");

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", hugeBuffer, {
        filename: "oversized.csv",
        contentType: "text/csv",
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/5 MB/i);
  });

  it("Wrong multipart field name → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("document", Buffer.from("firstName,lastName,email\nA,B,a@b.com"), {
        filename: "valid.csv",
        contentType: "text/csv",
      });

    expect(res.status).toBe(400);
  });

  it("Empty CSV file → 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", Buffer.from(""), {
        filename: "empty.csv",
        contentType: "text/csv",
      });

    expect(res.status).toBe(400);
  });
});

// ── Additional IDOR, Authorization, Input Validation & Rate Limiting ──────────

describe("IDOR — Cross-group invitation isolation", () => {
  it("Invitation ID from Group A cannot be revoked via Group B URL → 404", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupA = await createGroup(token);
    const groupB = await createGroup(token);

    const invRes = await request(app)
      .post(`/api/v1/groups/${groupA}/invitations`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    const invId = invRes.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupB}/invitations/${invId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe("Authorization — Extended MEMBER role restrictions", () => {
  it("MEMBER cannot update settings, delete group, list/revoke invitations, or run bulk import", async () => {
    const owner = createUser();
    const member = createUser();
    const ownerToken = tokenFor(owner.id);
    const memberToken = tokenFor(member.id);
    const groupId = await createGroup(ownerToken);

    mockStore.instance!.tables.groupMemberships.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      groupId,
      userId: member.id,
      role: "MEMBER",
      joinedAt: new Date(),
    });

    const inv = await request(app)
      .post(`/api/v1/groups/${groupId}/invitations`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});
    const invId = inv.body.data.id as string;

    const checks = await Promise.all([
      request(app)
        .patch(`/api/v1/groups/${groupId}/settings`)
        .set("Authorization", `Bearer ${memberToken}`)
        .send({ budget: 999 }),
      request(app)
        .delete(`/api/v1/groups/${groupId}`)
        .set("Authorization", `Bearer ${memberToken}`),
      request(app)
        .get(`/api/v1/groups/${groupId}/invitations`)
        .set("Authorization", `Bearer ${memberToken}`),
      request(app)
        .delete(`/api/v1/groups/${groupId}/invitations/${invId}`)
        .set("Authorization", `Bearer ${memberToken}`),
      request(app)
        .post(`/api/v1/groups/${groupId}/import/preview`)
        .set("Authorization", `Bearer ${memberToken}`)
        .attach("file", Buffer.from("firstName,lastName,email\nA,B,a@b.com"), {
          filename: "test.csv",
          contentType: "text/csv",
        }),
      request(app)
        .post(`/api/v1/groups/${groupId}/import/confirm`)
        .set("Authorization", `Bearer ${memberToken}`)
        .send({ rows: [{ firstName: "A", lastName: "B", email: "a@b.com" }] }),
    ]);

    for (const res of checks) {
      expect(res.status).toBe(403);
    }
  });
});

describe("Input validation — Additional boundary checks", () => {
  it("rejects negative participationFee, invalid currency code, and oversized description", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const negFee = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Fee Group", participationFee: -10 });
    expect(negFee.status).toBe(400);

    const badCurrency = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Currency Group", currency: "ETBB" });
    expect(badCurrency.status).toBe(400);

    const longDesc = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Desc Group", description: "x".repeat(501) });
    expect(longDesc.status).toBe(400);
  });
});

describe("Rate limiting — Enforcement and 429 response format", () => {
  it("returns standard 429 envelope once request limit is exceeded", async () => {
    const limitedApp = express();
    const limiter = createAuthRateLimiter({
      windowMs: 60_000,
      limit: 3,
      message: "Too many invitation validation attempts",
      skipInTest: false,
    });

    limitedApp.get("/api/v1/invitations/:code", limiter, (_req, res) => {
      res.status(200).json({ success: true });
    });

    for (let i = 0; i < 3; i++) {
      const ok = await request(limitedApp).get("/api/v1/invitations/test-code");
      expect(ok.status).toBe(200);
    }

    const blocked = await request(limitedApp).get("/api/v1/invitations/test-code");
    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      success: false,
      message: "Too many invitation validation attempts",
      errors: [],
    });
  });
});
