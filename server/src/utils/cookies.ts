import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";
import { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from "../middleware/csrf.middleware.js";
import { generateSecureToken } from "./crypto.js";

function getCookieBaseOptions(path = "/api/v1/auth"): CookieOptions {
  const isProduction = env.NODE_ENV === "production";

  return {
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path,
  };
}

export function setSessionCookies(res: Response, refreshToken: string, expiresAt: Date): string {
  const refreshOptions = getCookieBaseOptions("/api/v1/auth");
  const csrfOptions = getCookieBaseOptions("/");
  const csrfToken = generateSecureToken(24);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...refreshOptions,
    httpOnly: true,
    expires: expiresAt,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...csrfOptions,
    httpOnly: false,
    expires: expiresAt,
  });

  return csrfToken;
}

export function clearSessionCookies(res: Response): void {
  const refreshOptions = getCookieBaseOptions("/api/v1/auth");
  const csrfOptions = getCookieBaseOptions("/");

  res.clearCookie(REFRESH_COOKIE_NAME, { ...refreshOptions, httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...csrfOptions, httpOnly: false });
}
