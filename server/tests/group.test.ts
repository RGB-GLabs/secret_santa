import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { createInMemoryPrismaStore } from "./helpers/mock-prisma.js";
import { signAccessToken } from "../src/utils/jwt.js";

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

async function createGroupViaApi(token: string, overrides: Record<string, unknown> = {}) {
  const body = {
    name: "Test Group",
    visibility: "PRIVATE",
    registrationDeadline: new Date(Date.now() + 7 * 86400000).toISOString(),
    drawDate: new Date(Date.now() + 14 * 86400000).toISOString(),
    revealDate: new Date(Date.now() + 21 * 86400000).toISOString(),
    ...overrides,
  };
  const res = await request(app)
    .post("/api/v1/groups")
    .set("Authorization", `Bearer ${token}`)
    .send(body);
  return res;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockStore.instance?.reset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/v1/groups", () => {
  it("creates group and creator gets ADMIN membership", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const res = await createGroupViaApi(token);

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe("Test Group");
    expect(res.body.data.createdByName).toBe(`${user.firstName} ${user.lastName}`);
    expect(res.body.data.myRole).toBe("ADMIN");
    expect(res.body.data.memberCount).toBe(1);
    expect(res.body.data.participantCount).toBe(0);
    expect(res.body.data.status).toBe("DRAFT");
    expect(res.body.data.avatar).toBe("gift");
  });

  it("persists the chosen group avatar", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const res = await createGroupViaApi(token, { avatar: "reindeer" });

    expect(res.status).toBe(201);
    expect(res.body.data.avatar).toBe("reindeer");
  });

  it("400 when avatar is not a supported illustration", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const res = await createGroupViaApi(token, { avatar: "not-a-real-avatar" });

    expect(res.status).toBe(400);
  });

  it("400 when name is too short", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const res = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "X" });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Validation/i);
  });

  it("400 when drawDate is after revealDate", async () => {
    const user = createUser();
    const token = tokenFor(user.id);

    const res = await createGroupViaApi(token, {
      drawDate: new Date(Date.now() + 21 * 86400000).toISOString(),
      revealDate: new Date(Date.now() + 14 * 86400000).toISOString(),
    });

    expect(res.status).toBe(400);
    const errors = res.body.errors as Array<{ field: string }>;
    expect(errors.some((e) => e.field === "drawDate")).toBe(true);
  });

  it("401 when no token", async () => {
    const res = await request(app).post("/api/v1/groups").send({ name: "No Auth" });
    expect(res.status).toBe(401);
  });
});

describe("GET /api/v1/groups", () => {
  it("returns only groups the user is a member of", async () => {
    const userA = createUser();
    const userB = createUser();
    const tokenA = tokenFor(userA.id);
    const tokenB = tokenFor(userB.id);

    await createGroupViaApi(tokenA, { name: "Group A" });
    await createGroupViaApi(tokenB, { name: "Group B" });

    const res = await request(app).get("/api/v1/groups").set("Authorization", `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    const groups = res.body.data.groups as Array<{ name: string }>;
    expect(groups.some((g) => g.name === "Group A")).toBe(true);
    expect(groups.some((g) => g.name === "Group B")).toBe(false);
  });

  it("401 when no token", async () => {
    const res = await request(app).get("/api/v1/groups");
    expect(res.status).toBe(401);
  });
});

describe("GET /api/v1/groups/:groupId", () => {
  it("200 for a member", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(groupId);
  });

  it("404 for non-member on PRIVATE group (IDOR — existence not leaked)", async () => {
    const owner = createUser();
    const outsider = createUser();
    const ownerToken = tokenFor(owner.id);
    const outsiderToken = tokenFor(outsider.id);

    const created = await createGroupViaApi(ownerToken, { visibility: "PRIVATE" });
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${outsiderToken}`);

    expect(res.status).toBe(404);
  });

  it("200 for non-member on PUBLIC group", async () => {
    const owner = createUser();
    const outsider = createUser();
    const ownerToken = tokenFor(owner.id);
    const outsiderToken = tokenFor(outsider.id);

    const created = await createGroupViaApi(ownerToken, { visibility: "PUBLIC" });
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${outsiderToken}`);

    expect(res.status).toBe(200);
  });
});

describe("PATCH /api/v1/groups/:groupId", () => {
  it("admin can update group name", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Updated Name" });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("Updated Name");
  });

  it("admin can update the group avatar", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ avatar: "snowflake" });

    expect(res.status).toBe(200);
    expect(res.body.data.avatar).toBe("snowflake");

    const fetched = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.avatar).toBe("snowflake");
  });

  it("403 non-admin cannot update", async () => {
    const owner = createUser();
    const other = createUser();
    const ownerToken = tokenFor(owner.id);
    const otherToken = tokenFor(other.id);

    const created = await createGroupViaApi(ownerToken);
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ name: "Hacked" });

    expect(res.status).toBe(403);
  });

  it("admin can unlock a LOCKED group by changing status to ACTIVE", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    // Lock it first
    await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "LOCKED" });

    // Now unlock
    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "ACTIVE" });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("ACTIVE");
  });
});

describe("PATCH /api/v1/groups/:groupId/settings", () => {
  it("admin can update settings", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}/settings`)
      .set("Authorization", `Bearer ${token}`)
      .send({ budget: 2000 });

    expect(res.status).toBe(200);
    expect(res.body.data.budget).toBe("2000");
  });

  it("admin can still update draw and exchange dates when group status is COMPLETED", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "COMPLETED" });

    const newDrawDate = "2027-01-10T18:00:00.000Z";
    const newRevealDate = "2027-01-15T18:00:00.000Z";

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}/settings`)
      .set("Authorization", `Bearer ${token}`)
      .send({ drawDate: newDrawDate, revealDate: newRevealDate });

    expect(res.status).toBe(200);
    expect(res.body.data.drawDate).toBe(newDrawDate);
    expect(res.body.data.revealDate).toBe(newRevealDate);
  });

  it("403 when group is ARCHIVED", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    // Archive it
    await request(app)
      .patch(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "ARCHIVED" });

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}/settings`)
      .set("Authorization", `Bearer ${token}`)
      .send({ budget: 1 });

    expect(res.status).toBe(403);
  });
});

describe("DELETE /api/v1/groups/:groupId", () => {
  it("archives group (soft delete)", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const created = await createGroupViaApi(token);
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);

    // Verify group still exists but is ARCHIVED
    const group = mockStore.instance!.tables.groups.get(groupId);
    expect(group?.status).toBe("ARCHIVED");
  });

  it("403 non-admin cannot delete", async () => {
    const owner = createUser();
    const other = createUser();
    const ownerToken = tokenFor(owner.id);
    const otherToken = tokenFor(other.id);

    const created = await createGroupViaApi(ownerToken);
    const groupId = created.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${otherToken}`);

    expect(res.status).toBe(403);
  });
});
