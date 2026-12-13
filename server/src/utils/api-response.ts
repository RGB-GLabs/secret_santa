import type { Response } from "express";
import type { ApiErrorDetail, ApiErrorResponse, ApiSuccessResponse } from "../types/api.types.js";

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  message: string,
  data: T,
): Response<ApiSuccessResponse<T>> {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors: ApiErrorDetail[] = [],
  stack?: string,
): Response<ApiErrorResponse> {
  const payload: ApiErrorResponse = {
    success: false,
    message,
    errors,
  };

  if (stack) {
    payload.stack = stack;
  }

  return res.status(statusCode).json(payload);
}
