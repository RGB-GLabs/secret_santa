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

async function createGroup(token: string) {
  const res = await request(app)
    .post("/api/v1/groups")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Test Group",
      visibility: "PRIVATE",
      registrationDeadline: new Date(Date.now() + 7 * 86400000).toISOString(),
      drawDate: new Date(Date.now() + 14 * 86400000).toISOString(),
      revealDate: new Date(Date.now() + 21 * 86400000).toISOString(),
    });
  return res.body.data.id as string;
}

async function addParticipant(
  token: string,
  groupId: string,
  overrides: Record<string, unknown> = {},
) {
  return request(app)
    .post(`/api/v1/groups/${groupId}/participants`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      firstName: "Sara",
      lastName: "Test",
      email: `sara-${crypto.randomUUID()}@test.com`,
      gender: "FEMALE",
      ...overrides,
    });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockStore.instance?.reset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/v1/groups/:groupId/participants", () => {
  it("adds participant with defaults PENDING/UNPAID", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await addParticipant(token, groupId);

    expect(res.status).toBe(201);
    expect(res.body.data.firstName).toBe("Sara");
    expect(res.body.data.registrationStatus).toBe("PENDING");
    expect(res.body.data.paymentStatus).toBe("UNPAID");
  });

  it("400 when gender is missing", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${token}`)
      .send({ firstName: "Sara", lastName: "Test", email: "sara@test.com" });

    expect(res.status).toBe(400);
  });

  it("409 on duplicate email within group (@@unique constraint)", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const email = "dupe@test.com";

    await addParticipant(token, groupId, { email });
    const res = await addParticipant(token, groupId, { email });

    expect(res.status).toBe(409);
  });

  it("403 when caller is not a group member", async () => {
    const owner = createUser();
    const outsider = createUser();
    const ownerToken = tokenFor(owner.id);
    const outsiderToken = tokenFor(outsider.id);
    const groupId = await createGroup(ownerToken);

    const res = await addParticipant(outsiderToken, groupId);

    expect(res.status).toBe(403);
  });

  it("404 when groupId does not exist (IDOR)", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const fakeGroupId = crypto.randomUUID();

    const res = await addParticipant(token, fakeGroupId);

    expect(res.status).toBe(404);
  });
});

describe("GET /api/v1/groups/:groupId/participants", () => {
  it("lists participants for a group member", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    await addParticipant(token, groupId, { firstName: "Daniel", email: "daniel@test.com" });
    await addParticipant(token, groupId, { firstName: "Meron", email: "meron@test.com" });

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(2);
  });

  it("?search= filters by name", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    await addParticipant(token, groupId, { firstName: "Daniel", email: "daniel@test.com" });
    await addParticipant(token, groupId, { firstName: "Meron", email: "meron@test.com" });

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}/participants?search=daniel`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    const names = (res.body.data.participants as Array<{ firstName: string }>).map(
      (p) => p.firstName,
    );
    expect(names).toContain("Daniel");
    expect(names).not.toContain("Meron");
  });

  it("?gender= filters correctly", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    await addParticipant(token, groupId, { email: "male@test.com", gender: "MALE" });
    await addParticipant(token, groupId, { email: "female@test.com", gender: "FEMALE" });

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}/participants?gender=FEMALE`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    const genders = (res.body.data.participants as Array<{ gender: string }>).map((p) => p.gender);
    expect(genders.every((g) => g === "FEMALE")).toBe(true);
  });

  it("403 for non-member", async () => {
    const owner = createUser();
    const outsider = createUser();
    const ownerToken = tokenFor(owner.id);
    const outsiderToken = tokenFor(outsider.id);
    const groupId = await createGroup(ownerToken);

    const res = await request(app)
      .get(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${outsiderToken}`);

    expect(res.status).toBe(403);
  });
});

describe("PATCH /api/v1/groups/:groupId/participants/:participantId", () => {
  it("admin can update registrationStatus", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const added = await addParticipant(token, groupId);
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}/participants/${participantId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ registrationStatus: "REGISTERED" });

    expect(res.status).toBe(200);
    expect(res.body.data.registrationStatus).toBe("REGISTERED");
  });

  it("admin cannot manually update paymentStatus (Verify.ET only)", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const added = await addParticipant(token, groupId);
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}/participants/${participantId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ paymentStatus: "PAID" });

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/Verify\.ET/);
    expect(mockStore.instance!.tables.participants.get(participantId)!.paymentStatus).toBe(
      "UNPAID",
    );
  });

  it("403 non-admin cannot update paymentStatus", async () => {
    const owner = createUser();
    const member = createUser();
    const ownerToken = tokenFor(owner.id);
    const memberToken = tokenFor(member.id);
    const groupId = await createGroup(ownerToken);

    // Add member to group
    mockStore.instance!.tables.groupMemberships.set(crypto.randomUUID(), {
      id: crypto.randomUUID(),
      groupId,
      userId: member.id,
      role: "MEMBER",
      joinedAt: new Date(),
    });

    const added = await addParticipant(ownerToken, groupId);
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .patch(`/api/v1/groups/${groupId}/participants/${participantId}`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ paymentStatus: "PAID" });

    expect(res.status).toBe(403);
  });

  it("404 when participantId belongs to different group (IDOR)", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId1 = await createGroup(token);
    const groupId2 = await createGroup(token);

    // Add participant to group2
    const added = await addParticipant(token, groupId2);
    const participantId = added.body.data.id as string;

    // Try to update it via group1 URL
    const res = await request(app)
      .patch(`/api/v1/groups/${groupId1}/participants/${participantId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ registrationStatus: "REGISTERED" });

    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/v1/groups/:groupId/participants/:participantId", () => {
  it("admin can remove participant", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);
    const added = await addParticipant(token, groupId);
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId}/participants/${participantId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(mockStore.instance!.tables.participants.has(participantId)).toBe(false);
  });

  it("403 non-admin cannot remove", async () => {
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

    const added = await addParticipant(ownerToken, groupId);
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId}/participants/${participantId}`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(403);
  });

  it("404 when participant is from a different group", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId1 = await createGroup(token);
    const groupId2 = await createGroup(token);

    const added = await addParticipant(token, groupId2);
    const participantId = added.body.data.id as string;

    const res = await request(app)
      .delete(`/api/v1/groups/${groupId1}/participants/${participantId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});
