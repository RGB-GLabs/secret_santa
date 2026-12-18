import path from "node:path";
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

const FIXTURES = path.resolve("tests/fixtures");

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
      name: "Import Test Group",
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

describe("POST /api/v1/groups/:groupId/import/preview", () => {
  it("valid CSV returns correct preview shape", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-valid.csv"));

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.valid.length).toBe(5);
    expect(data.duplicatesInFile).toHaveLength(0);
    expect(data.duplicatesInGroup).toHaveLength(0);
    expect(data.errors).toHaveLength(0);
    expect(data.totalRows).toBe(5);
  });

  it("wrong MIME type (.txt) is rejected with 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-wrong-type.txt"));

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/CSV|Excel/i);
  });

  it("missing required columns returns 400", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-missing-columns.csv"));

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/Missing required columns/i);
  });

  it("row errors are returned per-row, good rows still in valid array", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-row-errors.csv"));

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.errors.length).toBeGreaterThan(0);
    expect(data.valid.length).toBeGreaterThan(0);
  });

  it("duplicate email within file lands in duplicatesInFile", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-dup-in-file.csv"));

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.duplicatesInFile.length).toBeGreaterThan(0);
  });

  it("email matching existing participant lands in duplicatesInGroup", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    // Pre-seed a participant with an email that's also in import-valid.csv
    await request(app)
      .post(`/api/v1/groups/${groupId}/participants`)
      .set("Authorization", `Bearer ${token}`)
      .send({ firstName: "Daniel", lastName: "Bekele", email: "daniel@test.com", gender: "MALE" });

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-valid.csv"));

    expect(res.status).toBe(200);
    const dups = res.body.data.duplicatesInGroup as Array<{ email: string }>;
    expect(dups.some((d) => d.email === "daniel@test.com")).toBe(true);
  });

  it("403 for non-admin member", async () => {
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
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${memberToken}`)
      .attach("file", path.join(FIXTURES, "import-valid.csv"));

    expect(res.status).toBe(403);
  });

  it("404 for non-existent group", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const fakeGroupId = crypto.randomUUID();

    const res = await request(app)
      .post(`/api/v1/groups/${fakeGroupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", path.join(FIXTURES, "import-valid.csv"));

    expect(res.status).toBe(404);
  });
});

describe("POST /api/v1/groups/:groupId/import/confirm", () => {
  it("imports valid rows, returns {imported: N, skipped: 0}", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const rows = [
      { firstName: "Daniel", lastName: "Bekele", email: "daniel@test.com" },
      { firstName: "Meron", lastName: "Alemu", email: "meron@test.com" },
    ];

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${token}`)
      .send({ rows });

    expect(res.status).toBe(200);
    expect(res.body.data.imported).toBe(2);
    expect(res.body.data.skipped).toBe(0);

    // Confirm participants exist in DB
    const dbParticipants = Array.from(mockStore.instance!.tables.participants.values()).filter(
      (p) => p.groupId === groupId,
    );
    expect(dbParticipants).toHaveLength(2);
  });

  it("re-running same rows returns {imported: 0, skipped: N}", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const rows = [{ firstName: "Daniel", lastName: "Bekele", email: "daniel@test.com" }];

    await request(app)
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${token}`)
      .send({ rows });

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${token}`)
      .send({ rows });

    expect(res.status).toBe(200);
    expect(res.body.data.imported).toBe(0);
    expect(res.body.data.skipped).toBe(1);
  });

  it("400 when rows array is empty", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${token}`)
      .send({ rows: [] });

    expect(res.status).toBe(400);
  });

  it("400 when a row has invalid email", async () => {
    const user = createUser();
    const token = tokenFor(user.id);
    const groupId = await createGroup(token);

    const res = await request(app)
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${token}`)
      .send({ rows: [{ firstName: "Bad", lastName: "Row", email: "not-an-email" }] });

    expect(res.status).toBe(400);
  });

  it("403 for non-admin", async () => {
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
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ rows: [{ firstName: "D", lastName: "B", email: "d@test.com" }] });

    expect(res.status).toBe(403);
  });
});
