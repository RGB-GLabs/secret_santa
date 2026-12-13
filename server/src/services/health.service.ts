import { checkDatabaseConnection } from "../config/database.js";
import { env } from "../config/env.js";
import type { HealthCheckData } from "../types/api.types.js";

export async function getHealthStatus(): Promise<{
  isHealthy: boolean;
  data: HealthCheckData;
}> {
  const isDatabaseConnected = await checkDatabaseConnection();

  return {
    isHealthy: isDatabaseConnected,
    data: {
      status: isDatabaseConnected ? "healthy" : "unhealthy",
      environment: env.NODE_ENV,
      database: isDatabaseConnected ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    },
  };
}
