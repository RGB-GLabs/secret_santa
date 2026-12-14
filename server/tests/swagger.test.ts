import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

describe("Swagger / OpenAPI Documentation (Keri — Phase 6)", () => {
  it("serves OpenAPI 3.0.3 JSON spec at /api/v1/docs.json", async () => {
    const res = await request(app).get("/api/v1/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.0.3");
    expect(res.body.paths["/preferences/me"]).toBeDefined();
    expect(res.body.paths["/chat/conversations"]).toBeDefined();
    expect(res.body.paths["/notifications"]).toBeDefined();
    expect(res.body.paths["/payments/groups/{groupId}/summary"]).toBeDefined();
  });

  it("serves HTML API documentation page at /api/v1/docs", async () => {
    const res = await request(app).get("/api/v1/docs");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.text).toContain("Secret Santa API v1");
  });
});
