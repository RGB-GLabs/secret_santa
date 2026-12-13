import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { Prisma } from "../generated/prisma/client.js";
import type { ApiErrorDetail } from "../types/api.types.js";
import { sendError } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";

const CONNECTION_STRING_PATTERN = /postgres(?:ql)?:\/\/[^\s"']+/gi;

function sanitizeErrorMessage(message: string): string {
  return message.replace(CONNECTION_STRING_PATTERN, "[REDACTED_DATABASE_URL]");
}

function handlePrismaKnownError(err: Prisma.PrismaClientKnownRequestError): {
  statusCode: number;
  message: string;
  errors: ApiErrorDetail[];
} {
  switch (err.code) {
    case "P2002":
      return {
        statusCode: 409,
        message: "A record with this unique value already exists",
        errors: [],
      };
    case "P2025":
      return {
        statusCode: 404,
        message: "Requested record was not found",
        errors: [],
      };
    case "P2003":
      return {
        statusCode: 400,
        message: "Invalid reference to a related record",
        errors: [],
      };
    default:
      return {
        statusCode: 500,
        message: "A database error occurred",
        errors: [],
      };
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const isProduction = env.NODE_ENV === "production";
  const isDevelopment = env.NODE_ENV === "development";

  let statusCode = 500;
  let message = "Internal server error";
  let errors: ApiErrorDetail[] = [];

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = sanitizeErrorMessage(err.message);
    errors = err.errors;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";
    errors = err.issues.map((issue) => ({
      field: issue.path.join(".") || undefined,
      message: issue.message,
    }));
  } else if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as SyntaxError & { status?: number }).status === 400 &&
    "body" in err
  ) {
    statusCode = 400;
    message = "Invalid JSON payload";
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const mapped = handlePrismaKnownError(err);
    statusCode = mapped.statusCode;
    message = mapped.message;
    errors = mapped.errors;
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    message = "Invalid database query parameters";
  } else if (err instanceof Prisma.PrismaClientInitializationError) {
    statusCode = 503;
    message = "Database service is currently unavailable";
  } else if (err instanceof Prisma.PrismaClientRustPanicError) {
    statusCode = 500;
    message = "A critical database engine error occurred";
  } else if (err instanceof Error) {
    message = isProduction ? "Internal server error" : sanitizeErrorMessage(err.message);
  }

  if (!isProduction && env.NODE_ENV !== "test") {
    const safeLog = err instanceof Error ? sanitizeErrorMessage(err.stack ?? err.message) : err;
    console.error("[ErrorHandler]", safeLog);
  } else if (isProduction && statusCode >= 500) {
    const safeMsg = err instanceof Error ? sanitizeErrorMessage(err.message) : "Unknown error";
    console.error(`[ErrorHandler] ${statusCode}: ${safeMsg}`);
  }

  const stack =
    isDevelopment && err instanceof Error && err.stack
      ? sanitizeErrorMessage(err.stack)
      : undefined;

  sendError(res, statusCode, message, errors, stack);
}
