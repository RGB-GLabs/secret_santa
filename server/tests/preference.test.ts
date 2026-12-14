import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signActorToken } from "../src/middleware/keri-context.middleware.js";
import { defaultPreferenceRepo } from "../src/services/preference.service.js";

describe("Gift Preferences API (Keri — Phase 5)", () => {
  const giverToken = signActorToken({
    id: "usr-giver-1",
    email: "giver@example.com",
    role: "participant",
  });
  const recipientToken = signActorToken({
    id: "usr-recipient-2",
    email: "recipient@example.com",
    role: "participant",
  });
  const strangerToken = signActorToken({
    id: "usr-stranger-3",
    email: "stranger@example.com",
    role: "participant",
  });

  beforeEach(() => {
    defaultPreferenceRepo.clear();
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

    defaultPreferenceRepo.seedAssignment({
      groupId: "grp-1",
      giverUserId: "usr-giver-1",
      recipientUserId: "usr-recipient-2",
      recipientName: "Emma Participant",
    });

    // Unassigned user is blocked with 403
    const forbidden = await request(app)
      .get("/api/v1/preferences/groups/grp-1/recipient")
      .set("Authorization", `Bearer ${strangerToken}`);
    expect(forbidden.status).toBe(403);

    // Assigned Secret Santa retrieves recipient preferences without userId exposure
    const allowed = await request(app)
      .get("/api/v1/preferences/groups/grp-1/recipient")
      .set("Authorization", `Bearer ${giverToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.recipientName).toBe("Emma Participant");
    expect(allowed.body.data.preferences.loveToReceive).toBe(
      "Hardcover mystery book",
    );
    expect(allowed.body.data.preferences.userId).toBeUndefined();
  });
});
