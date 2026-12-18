import crypto from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

function createUser(overrides: Record<string, unknown> = {}) {
  const id = crypto.randomUUID();
  const user = {
    id,
    email: `load-${id.slice(0, 8)}@test.com`,
    passwordHash: "hash",
    firstName: "Load",
    lastName: "Tester",
    profilePicture: null,
    role: "USER" as const,
    isEmailVerified: true,
    isActive: true,
    registrationPaymentStatus: "NOT_REQUIRED" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
  mockStore.instance!.tables.users.set(user.id, user);
  return user;
}

function tokenFor(userId: string) {
  return signAccessToken(userId, "USER");
}

beforeEach(() => {
  mockStore.instance?.reset();
});

describe("Load & Concurrency Testing — Phase 3 API", () => {
  it("handles 50 concurrent group creations and reads without 5xx errors", async () => {
    const owner = createUser();
    const token = tokenFor(owner.id);

    const start = performance.now();
    const creations = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        request(app)
          .post("/api/v1/groups")
          .set("Authorization", `Bearer ${token}`)
          .send({ name: `Load Group ${i + 1}`, budget: 500 + i }),
      ),
    );
    const elapsedMs = performance.now() - start;

    for (const res of creations) {
      expect(res.status).toBe(201);
    }

    const listRes = await request(app)
      .get("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.groups).toHaveLength(50);
    expect(elapsedMs).toBeLessThan(10_000);
  });

  it("handles 60 concurrent participant creations and paginated queries consistently", async () => {
    const owner = createUser();
    const token = tokenFor(owner.id);

    const groupRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "High Volume Group" });
    const groupId = groupRes.body.data.id as string;

    const results = await Promise.all(
      Array.from({ length: 60 }, (_, i) =>
        request(app)
          .post(`/api/v1/groups/${groupId}/participants`)
          .set("Authorization", `Bearer ${token}`)
          .send({
            firstName: `Person${String(i).padStart(2, "0")}`,
            lastName: "Load",
            email: `p${i}@loadtest.com`,
            gender: i % 2 === 0 ? "FEMALE" : "MALE",
          }),
      ),
    );

    for (const res of results) {
      expect(res.status).toBe(201);
    }

    const [p1, p2, p3] = await Promise.all([
      request(app)
        .get(`/api/v1/groups/${groupId}/participants?page=1&limit=20&sortBy=firstName&order=asc`)
        .set("Authorization", `Bearer ${token}`),
      request(app)
        .get(`/api/v1/groups/${groupId}/participants?page=2&limit=20&sortBy=firstName&order=asc`)
        .set("Authorization", `Bearer ${token}`),
      request(app)
        .get(`/api/v1/groups/${groupId}/participants?page=3&limit=20&sortBy=firstName&order=asc`)
        .set("Authorization", `Bearer ${token}`),
    ]);

    expect(p1.body.data.total).toBe(60);
    expect(p1.body.data.participants).toHaveLength(20);
    expect(p2.body.data.participants).toHaveLength(20);
    expect(p3.body.data.participants).toHaveLength(20);
  });

  it("processes a 200-row CSV bulk import preview and confirm within latency budget", async () => {
    const owner = createUser();
    const token = tokenFor(owner.id);

    const groupRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Bulk 200 Group" });
    const groupId = groupRes.body.data.id as string;

    const csvLines = [
      "firstName,lastName,email,gender",
      ...Array.from(
        { length: 200 },
        (_, i) => `User${i},Bulk,bulk${i}@loadtest.com,${i % 2 === 0 ? "FEMALE" : "MALE"}`,
      ),
    ].join("\n");

    const start = performance.now();
    const previewRes = await request(app)
      .post(`/api/v1/groups/${groupId}/import/preview`)
      .set("Authorization", `Bearer ${token}`)
      .attach("file", Buffer.from(csvLines), {
        filename: "bulk-200.csv",
        contentType: "text/csv",
      });
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.valid).toHaveLength(200);

    const confirmRes = await request(app)
      .post(`/api/v1/groups/${groupId}/import/confirm`)
      .set("Authorization", `Bearer ${token}`)
      .send({ rows: previewRes.body.data.valid });
    const elapsedMs = performance.now() - start;

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data).toEqual({ imported: 200, skipped: 0 });
    expect(elapsedMs).toBeLessThan(10_000);
  });

  it("handles concurrent invitation acceptance race without duplicate memberships or 5xx errors", async () => {
    const admin = createUser();
    const joiner = createUser();
    const adminToken = tokenFor(admin.id);
    const joinerToken = tokenFor(joiner.id);

    const groupRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Race Condition Group" });
    const groupId = groupRes.body.data.id as string;

    const invRes = await request(app)
      .post(`/api/v1/groups/${groupId}/invitations`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});
    const code = invRes.body.data.code as string;

    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/v1/invitations/${code}/accept`)
          .set("Authorization", `Bearer ${joinerToken}`),
      ),
    );

    const statuses = attempts.map((r) => r.status);
    expect(statuses.every((s) => s < 500)).toBe(true);
    expect(statuses.filter((s) => s === 200).length).toBeLessThanOrEqual(1);
  });
});
