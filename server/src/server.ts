import type { Server } from "node:http";
import { app } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { attachSocketServer } from "./sockets/index.js";

let server: Server | undefined;
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.info(`\nReceived ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out. Forcing exit.");
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
      console.info("HTTP server closed.");
    }

    await disconnectDatabase();
    console.info("Database connection closed.");
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    console.error(
      "Error during graceful shutdown:",
      error instanceof Error ? error.message : error,
    );
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    console.info("Connected to Supabase PostgreSQL via Prisma.");

    server = app.listen(env.PORT, () => {
      console.info(`Secret Santa API listening on port ${env.PORT} (${env.NODE_ENV})`);
    });

    attachSocketServer(server);

    server.on("error", (error) => {
      console.error("HTTP server error:", error.message);
      void shutdown("SERVER_ERROR");
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown startup error";
    console.error(`Failed to start server: ${message}`);
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason instanceof Error ? reason.message : reason);
  void shutdown("UNHANDLED_REJECTION");
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error.message);
  void shutdown("UNCAUGHT_EXCEPTION");
});

void startServer();
