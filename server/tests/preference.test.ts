import crypto from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { signAccessToken } from "../src/utils/jwt.js";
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

describe("Gift Preferences API (Keri — Phase 5)", () => {
  const giverId = "11111111-1111-4111-8111-111111111111";
  const recipientId = "22222222-2222-4222-8222-222222222222";
  const strangerId = "33333333-3333-4333-8333-333333333333";
  const groupId = "44444444-4444-4444-8444-444444444444";

  const giverToken = signAccessToken(giverId, "USER");
  const recipientToken = signAccessToken(recipientId, "USER");
  const strangerToken = signAccessToken(strangerId, "USER");

  beforeEach(() => {
    const store = mockStore.instance!;
    store.reset();
    const now = new Date();
    for (const [id, email, firstName] of [
      [giverId, "giver@example.com", "Giver"],
      [recipientId, "recipient@example.com", "Emma"],
      [strangerId, "stranger@example.com", "Stranger"],
    ] as const) {
      store.tables.users.set(id, {
        id,
        email,
        passwordHash: "hash",
        firstName,
        lastName: "User",
        profilePicture: null,
        role: "USER",
        isEmailVerified: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/v1/preferences/me");
    expect(res.status).toBe(401);
  });

  it("creates, rejects duplicate POST, and updates preferences via PUT", async () => {
    const payload = {
      favoriteColors: ["Wine Red", "Forest Green"],
      hobbies: "Pour-over coffee, chess",
      favoriteCategories: ["Coffee & Tea", "Books & Stationery"],
      loveToReceive: "Ethiopian coffee beans",
      avoidReceiving: "Scented candles",
      dietaryNotes: "Nut-free",
      additionalNotes: "Surprise me!",
    };

    const created = await request(app)
      .post("/api/v1/preferences/me")
      .set("Authorization", `Bearer ${recipientToken}`)
      .send(payload);
    expect(created.status).toBe(201);
    expect(created.body.data.preference.hobbies).toBe("Pour-over coffee, chess");

    const duplicate = await request(app)
      .post("/api/v1/preferences/me")
      .set("Authorization", `Bearer ${recipientToken}`)
      .send(payload);
    expect(duplicate.status).toBe(409);

    const updated = await request(app)
      .put("/api/v1/preferences/me")
      .set("Authorization", `Bearer ${recipientToken}`)
      .send({ hobbies: "Espresso, mystery novels" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.preference.hobbies).toBe(
      "Espresso, mystery novels",
    );

    const fetched = await request(app)
      .get("/api/v1/preferences/me")
      .set("Authorization", `Bearer ${recipientToken}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.preference.favoriteColors).toEqual([
      "Wine Red",
      "Forest Green",
    ]);
  });

  it("restricts recipient preferences strictly to their assigned Secret Santa", async () => {
    await request(app)
      .put("/api/v1/preferences/me")
      .set("Authorization", `Bearer ${recipientToken}`)
      .send({
        favoriteColors: ["Cream"],
        loveToReceive: "Hardcover mystery book",
      });

    const store = mockStore.instance!;
    const drawId = crypto.randomUUID();
    store.tables.assignments.set("asg-pref-1", {
      id: "asg-pref-1",
      drawId,
      groupId,
      giverParticipantId: crypto.randomUUID(),
      giverUserId: giverId,
      recipientParticipantId: crypto.randomUUID(),
      recipientUserId: recipientId,
      recipientName: "Emma Participant",
      recipientGender: "female",
      isCrossGender: true,
      isRevealed: false,
      revealedAt: null,
      createdAt: new Date(),
    });

    // Unassigned user is blocked with 403
    const forbidden = await request(app)
      .get(`/api/v1/preferences/groups/${groupId}/recipient`)
      .set("Authorization", `Bearer ${strangerToken}`);
    expect(forbidden.status).toBe(403);

    // Assigned Secret Santa retrieves recipient preferences without userId exposure
    const allowed = await request(app)
      .get(`/api/v1/preferences/groups/${groupId}/recipient`)
      .set("Authorization", `Bearer ${giverToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.recipientName).toBe("Emma Participant");
    expect(allowed.body.data.preferences.loveToReceive).toBe(
      "Hardcover mystery book",
    );
    expect(allowed.body.data.preferences.userId).toBeUndefined();
  });
});
