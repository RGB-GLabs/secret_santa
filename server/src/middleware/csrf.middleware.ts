import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { timingSafeEqualStrings } from "../utils/crypto.js";

export const REFRESH_COOKIE_NAME = "refresh_token";
export const CSRF_COOKIE_NAME = "csrf_token";
export const CSRF_HEADER_NAME = "x-csrf-token";

function getAllowedOrigin(): string {
  return new URL(env.FRONTEND_URL).origin;
}

/**
 * Validates Origin/Referer against FRONTEND_URL and verifies the double-submit
 * CSRF token whenever cookie-based refresh/logout authentication is used.
 */
export function verifyCookieCsrf(options: { requireTokenCookie?: boolean } = {}) {
  const { requireTokenCookie = true } = options;

  return (req: Request, _res: Response, next: NextFunction): void => {
    const allowedOrigin = getAllowedOrigin();
    const originHeader = req.get("origin");
    const refererHeader = req.get("referer");

    if (originHeader) {
      try {
        if (new URL(originHeader).origin !== allowedOrigin) {
          next(new AppError("CSRF validation failed: invalid request origin", 403));
          return;
        }
      } catch {
        next(new AppError("CSRF validation failed: malformed origin header", 403));
        return;
      }
    } else if (refererHeader) {
      try {
        if (new URL(refererHeader).origin !== allowedOrigin) {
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
