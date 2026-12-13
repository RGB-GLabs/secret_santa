import type { Request, Response } from "express";
import { getHealthStatus } from "../services/health.service.js";
import { sendSuccess } from "../utils/api-response.js";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const { isHealthy, data } = await getHealthStatus();

  if (!isHealthy) {
    res.status(503).json({
      success: false,
      message: "Secret Santa API is degraded",
      data,
    });
    return;
  }

  sendSuccess(res, 200, "Secret Santa API is running", data);
}
