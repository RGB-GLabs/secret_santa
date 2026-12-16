import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";
import { CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from "../middleware/csrf.middleware.js";
import { generateSecureToken } from "./crypto.js";

function getCookieBaseOptions(): CookieOptions {
  const isProduction = env.NODE_ENV === "production";

  return {
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/api/v1/auth",
  };
}

export function setSessionCookies(res: Response, refreshToken: string, expiresAt: Date): void {
  const baseOptions = getCookieBaseOptions();
  const csrfToken = generateSecureToken(24);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseOptions,
    httpOnly: true,
    expires: expiresAt,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseOptions,
    httpOnly: false,
    expires: expiresAt,
  });
}

export function clearSessionCookies(res: Response): void {
  const baseOptions = getCookieBaseOptions();

  res.clearCookie(REFRESH_COOKIE_NAME, { ...baseOptions, httpOnly: true });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseOptions, httpOnly: false });
}
