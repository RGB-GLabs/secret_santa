import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express, type Request, type Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { notFoundHandler } from "./middleware/not-found.middleware.js";
import apiRouter from "./routes/index.js";
import { sendSuccess } from "./utils/api-response.js";
import { createOriginValidator, parseAllowedOrigins } from "./utils/cors.js";

export function createApp(): Express {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  const allowedOrigins = parseAllowedOrigins(
    env.FRONTEND_URL,
    env.APP_URL,
    env.ADMIN_URL,
    env.CORS_ORIGINS,
    env.SOCKET_CORS_ORIGIN,
  );

  app.use(helmet());
  app.use(
    cors({
      origin: createOriginValidator(allowedOrigins),
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "X-Registration-Token"],
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  app.use(
    morgan(env.NODE_ENV === "production" ? "combined" : "dev", {
      skip: () => env.NODE_ENV === "test",
    }),
  );

  app.get("/", (_req: Request, res: Response) => {
    sendSuccess(res, 200, "Secret Santa API", {
      version: "v1",
      health: "/api/v1/health",
    });
  });

  app.use("/api/v1", apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();

export default app;
