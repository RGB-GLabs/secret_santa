import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { timingSafeEqualStrings } from "../utils/crypto.js";
import { parseAllowedOrigins } from "../utils/cors.js";

export const REFRESH_COOKIE_NAME = "refresh_token";
export const CSRF_COOKIE_NAME = "csrf_token";
export const CSRF_HEADER_NAME = "x-csrf-token";

function getAllowedOrigins(): Set<string> {
  const configured = parseAllowedOrigins(
    env.FRONTEND_URL,
    env.APP_URL,
    env.ADMIN_URL,
    env.CORS_ORIGINS,
  );
  const origins = new Set<string>();
  for (const item of configured) {
    try {
      origins.add(new URL(item).origin);
    } catch {
      origins.add(item);
    }
  }
  return origins;
}

/**
 * Validates Origin/Referer against allowed frontend/admin origins and verifies
 * the double-submit CSRF token whenever cookie-based refresh/logout authentication is used.
 */
export function verifyCookieCsrf(options: { requireTokenCookie?: boolean } = {}) {
  const { requireTokenCookie = true } = options;

  return (req: Request, _res: Response, next: NextFunction): void => {
    const allowedOrigins = getAllowedOrigins();
    const originHeader = req.get("origin");
    const refererHeader = req.get("referer");

    if (originHeader) {
      try {
        if (!allowedOrigins.has(new URL(originHeader).origin)) {
          next(new AppError("CSRF validation failed: invalid request origin", 403));
          return;
        }
      } catch {
        next(new AppError("CSRF validation failed: malformed origin header", 403));
        return;
      }
    } else if (refererHeader) {
      try {
        if (!allowedOrigins.has(new URL(refererHeader).origin)) {
          next(new AppError("CSRF validation failed: invalid referer origin", 403));
          return;
        }
      } catch {
        next(new AppError("CSRF validation failed: malformed referer header", 403));
        return;
      }
    }

    const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
    const hasRefreshCookie = Boolean(cookies[REFRESH_COOKIE_NAME]);

    if (!hasRefreshCookie && !requireTokenCookie) {
      next();
      return;
    }

    if (hasRefreshCookie) {
      const csrfCookie = cookies[CSRF_COOKIE_NAME];
      const csrfHeader = req.get(CSRF_HEADER_NAME);

      if (!csrfCookie || !csrfHeader || !timingSafeEqualStrings(csrfCookie, csrfHeader)) {
        next(new AppError("CSRF validation failed: missing or invalid CSRF token", 403));
        return;
      }
    }

    next();
  };
}
