import type { ApiErrorDetail } from "../types/api.types.js";

/**
 * Operational application error with HTTP status code and structured error details.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errors: ApiErrorDetail[];
  public readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, errors: ApiErrorDetail[] = []) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
