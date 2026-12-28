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
    gender: "FEMALE" as string | null,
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

async function createGroup(token: string) {
  const res = await request(app)
    .post("/api/v1/groups")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Invitation Test Group",
      visibility: "PRIVATE",
      registrationDeadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      drawDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      revealDate: new Date(Date.now() + 21 * 86400000).toISOString(),
    });
  return res.body.data.id as string;
}

async function createInvitation(token: string, groupId: string, body: Record<string, unknown> = {}) {
  return request(app)
    .post(`/api/v1/groups/${groupId}/invitations`)
    .set("Authorization", `Bearer ${token}`)
    .send({ expiresInDays: 7, ...body });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockStore.instance?.reset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/v1/groups/:groupId/invitations", () => {
  it("creates invitation with 32-char hex code and correct link", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await createInvitation(token, groupId);

    expect(res.status).toBe(201);
    expect(res.body.data.code).toHaveLength(32);
    expect(res.body.data.link).toContain(res.body.data.code);
    expect(res.body.data.status).toBe("PENDING");
  });

  it("409 on duplicate active targeted email invitation", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    await createInvitation(token, groupId, { email: "target@test.com" });
    const res = await createInvitation(token, groupId, { email: "target@test.com" });

    expect(res.status).toBe(409);
  });

  it("403 non-admin cannot create invitation", async () => {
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

    const res = await createInvitation(memberToken, groupId);

    expect(res.status).toBe(403);
  });
});

describe("GET /api/v1/groups/:groupId/invitations", () => {
  it("admin sees all invitations", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    await createInvitation(token, groupId);
    await createInvitation(token, groupId, { email: "one@test.com" });

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}/invitations`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.invitations.length).toBeGreaterThanOrEqual(2);
  });

  it("403 non-admin member cannot list", async () => {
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
      .get(`/api/v1/groups/${groupId}/invitations`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(403);
  });
});

describe("GET /api/v1/invitations/:code (public)", () => {
  it("200 for valid pending code (no auth required)", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const inv = await createInvitation(token, groupId);
    const code = inv.body.data.code as string;

    const res = await request(app).get(`/api/v1/invitations/${code}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("PENDING");
    expect(res.body.data.code).toBe(code);
  });

  it("validates uppercase code case-insensitively", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const inv = await createInvitation(token, groupId);
    const code = inv.body.data.code as string;

    const res = await request(app).get(`/api/v1/invitations/${code.toUpperCase()}`);

    expect(res.status).toBe(200);
    expect(res.body.data.code).toBe(code);
  });

  it("404 for unknown code", async () => {
    const res = await request(app).get("/api/v1/invitations/thiscodeisnotreal12345678901234");
    expect(res.status).toBe(404);
  });

  it("400 for revoked code", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const inv = await createInvitation(token, groupId);
    const code = inv.body.data.code as string;
    const invId = inv.body.data.id as string;

    // Revoke it
    await request(app)
      .delete(`/api/v1/groups/${groupId}/invitations/${invId}`)
      .set("Authorization", `Bearer ${token}`);

    const res = await request(app).get(`/api/v1/invitations/${code}`);
    expect(res.status).toBe(400);
  });
});

describe("POST /api/v1/invitations/:code/accept", () => {
  it("creates GroupMembership + Participant for accepting user", async () => {
    const owner = createUser();
    const joiner = createUser();
    const ownerToken = tokenFor(owner.id);
    const joinerToken = tokenFor(joiner.id);
    const groupId = await createGroup(ownerToken);

    const inv = await createInvitation(ownerToken, groupId);
    const code = inv.body.data.code as string;

    const res = await request(app)
      .post(`/api/v1/invitations/${code}/accept`)
      .set("Authorization", `Bearer ${joinerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("ACCEPTED");
    expect(res.body.data.acceptedAt).not.toBeNull();

    // Verify membership was created
    const membership = Array.from(mockStore.instance!.tables.groupMemberships.values()).find(
      (m) => m.groupId === groupId && m.userId === joiner.id,
    );
    expect(membership).toBeDefined();
    expect(membership?.role).toBe("MEMBER");

    // Verify participant record was created as REGISTERED with user's gender
    const participant = Array.from(mockStore.instance!.tables.participants.values()).find(
      (p) => p.groupId === groupId && p.email === joiner.email,
    );
    expect(participant).toBeDefined();
    expect(participant?.registrationStatus).toBe("REGISTERED");
    expect(participant?.gender).toBe("FEMALE");
  });

  it("400 on second accept of already accepted invitation", async () => {
    const owner = createUser();
    const joiner = createUser();
    const ownerToken = tokenFor(owner.id);
    const joinerToken = tokenFor(joiner.id);
    const groupId = await createGroup(ownerToken);

    const inv = await createInvitation(ownerToken, groupId);
    const code = inv.body.data.code as string;

    await request(app)
      .post(`/api/v1/invitations/${code}/accept`)
      .set("Authorization", `Bearer ${joinerToken}`);

    const res = await request(app)
      .post(`/api/v1/invitations/${code}/accept`)
      .set("Authorization", `Bearer ${joinerToken}`);

    expect(res.status).toBe(400);
  });

  it("409 if user is already a member (via different invite)", async () => {
    const owner = createUser();
    const joiner = createUser();
    const ownerToken = tokenFor(owner.id);
    const joinerToken = tokenFor(joiner.id);
    const groupId = await createGroup(ownerToken);

    // Add joiner as existing member directly
    mockStore.instance!.tables.groupMemberships.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      groupId,
      userId: joiner.id,
      role: "MEMBER",
      joinedAt: new Date(),
    });

    const inv = await createInvitation(ownerToken, groupId);
    const code = inv.body.data.code as string;

    const res = await request(app)
      .post(`/api/v1/invitations/${code}/accept`)
      .set("Authorization", `Bearer ${joinerToken}`);

    expect(res.status).toBe(409);
  });

  it("401 without auth", async () => {
    const res = await request(app).post("/api/v1/invitations/fakecode123/accept");
    expect(res.status).toBe(401);
  });
});

describe("POST /api/v1/invitations/:code/decline", () => {
  it("sets status to DECLINED", async () => {
    const owner = createUser();
    const user = createUser();
    const ownerToken = tokenFor(owner.id);
    const userToken = tokenFor(user.id);
    const groupId = await createGroup(ownerToken);

    const inv = await createInvitation(ownerToken, groupId);
    const code = inv.body.data.code as string;

    const res = await request(app)
      .post(`/api/v1/invitations/${code}/decline`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("DECLINED");
  });
});

describe("DELETE /api/v1/groups/:groupId/invitations/:invitationId", () => {
  it("admin can revoke a PENDING invitation", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const inv = await createInvitation(token, groupId);
    const invId = inv.body.data.id as string;
    const code = inv.body.data.code as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId}/invitations/${invId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("REVOKED");

    // Confirm revoked in DB
    const dbInv = mockStore.instance!.tables.invitations.get(invId);
    expect(dbInv?.status).toBe("REVOKED");
    // Validate endpoint should now return 400
    const validateRes = await request(app).get(`/api/v1/invitations/${code}`);
    expect(validateRes.status).toBe(400);
  });

  it("403 non-admin cannot revoke", async () => {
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

    const inv = await createInvitation(ownerToken, groupId);
    const invId = inv.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId}/invitations/${invId}`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(403);
  });
});
