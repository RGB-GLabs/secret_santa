import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { app } from "../src/app.js";
import { checkDatabaseConnection, prisma } from "../src/config/database.js";
import { env, parseEnv } from "../src/config/env.js";
import { errorHandler } from "../src/middleware/error.middleware.js";
import { notFoundHandler } from "../src/middleware/not-found.middleware.js";
import { AppError } from "../src/utils/app-error.js";

describe("Secret Santa API — Phase 1 Foundation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("GET /", () => {
    it("returns API metadata with standard success envelope", async () => {
      const response = await request(app).get("/");

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        success: true,
        message: "Secret Santa API",
        data: {
          version: "v1",
          health: "/api/v1/health",
        },
      });
    });
  });

  describe("GET /api/v1/health", () => {
    it("returns 200 and healthy status when database check succeeds", async () => {
      vi.spyOn(prisma, "$queryRaw").mockResolvedValue([{ "?column?": 1 }]);

      const response = await request(app).get("/api/v1/health");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe("Secret Santa API is running");
      expect(response.body.data).toMatchObject({
        status: "healthy",
        environment: "test",
        database: "connected",
      });
      expect(typeof response.body.data.timestamp).toBe("string");
      expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
    });

    it("returns 503 and unhealthy status when database check fails", async () => {
      vi.spyOn(prisma, "$queryRaw").mockRejectedValue(new Error("Connection refused"));

      const response = await request(app).get("/api/v1/health");

      expect(response.status).toBe(503);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Secret Santa API is degraded");
      expect(response.body.data).toMatchObject({
        status: "unhealthy",
        environment: "test",
        database: "disconnected",
      });
      expect(typeof response.body.data.timestamp).toBe("string");
    });
  });

  describe("Database health check helper", () => {
    it("returns true when Prisma raw query resolves", async () => {
      const querySpy = vi.spyOn(prisma, "$queryRaw").mockResolvedValue([{ "?column?": 1 }]);

      const connected = await checkDatabaseConnection();

      expect(connected).toBe(true);
      expect(querySpy).toHaveBeenCalledTimes(1);
    });

    it("returns false without throwing when Prisma raw query rejects", async () => {
      vi.spyOn(prisma, "$queryRaw").mockRejectedValue(new Error("DB unreachable"));

      const connected = await checkDatabaseConnection();

      expect(connected).toBe(false);
    });
  });

  describe("404 Not Found handling", () => {
    it("returns consistent 404 error response for unknown routes", async () => {
      const response = await request(app).get("/api/v1/nonexistent-route");

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        success: false,
        message: "Route GET /api/v1/nonexistent-route not found",
        errors: [],
      });
      expect(response.body.stack).toBeUndefined();
    });
  });

  describe("Centralized error handling", () => {
    function createErrorTestApp() {
      const testApp = express();
      testApp.use(express.json());

      testApp.get("/app-error", () => {
        throw new AppError("Forbidden resource", 403, [{ message: "Access denied" }]);
      });

      testApp.get("/zod-error", () => {
        z.object({ email: z.string().email() }).parse({ email: "not-an-email" });
      });

      testApp.get("/secret-leak", () => {
        throw new Error("Failed connecting to postgresql://admin:supersecret@db.host:5432/app");
      });

      testApp.post("/json-body", (_req, res) => {
        res.json({ ok: true });
      });

      testApp.use(notFoundHandler);
      testApp.use(errorHandler);
      return testApp;
    }

    it("formats AppError consistently", async () => {
      const response = await request(createErrorTestApp()).get("/app-error");

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        success: false,
        message: "Forbidden resource",
        errors: [{ message: "Access denied" }],
      });
    });

    it("formats ZodError as 400 validation error", async () => {
      const response = await request(createErrorTestApp()).get("/zod-error");

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Validation failed");
      expect(response.body.errors).toEqual([
        {
          field: "email",
          message: expect.any(String),
        },
      ]);
    });

    it("handles malformed JSON payloads with 400", async () => {
      const response = await request(createErrorTestApp())
        .post("/json-body")
        .set("Content-Type", "application/json")
        .send("{invalid-json");

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        message: "Invalid JSON payload",
        errors: [],
      });
    });

    it("redacts database connection strings and hides stack traces in production", async () => {
      vi.spyOn(env, "NODE_ENV", "get").mockReturnValue("production");

      const response = await request(createErrorTestApp()).get("/secret-leak");

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        message: "Internal server error",
        errors: [],
      });
      expect(response.body.stack).toBeUndefined();
      expect(JSON.stringify(response.body)).not.toContain("supersecret");
    });

    it("redacts database connection strings even outside production", async () => {
      const response = await request(createErrorTestApp()).get("/secret-leak");

      expect(response.status).toBe(500);
      expect(response.body.message).toContain("[REDACTED_DATABASE_URL]");
      expect(response.body.message).not.toContain("supersecret");
    });
  });

  describe("Environment validation", () => {
    it("rejects placeholder database URLs with clear error messages and no secret leaks", () => {
      expect(() =>
        parseEnv({
          NODE_ENV: "development",
          PORT: "5000",
          DATABASE_URL: "YOUR_SUPABASE_POOLER_CONNECTION_STRING",
          DIRECT_URL: "YOUR_SUPABASE_DIRECT_CONNECTION_STRING",
          FRONTEND_URL: "http://localhost:5173",
        }),
      ).toThrow(/DATABASE_URL.*placeholder/i);
    });
  });
});
