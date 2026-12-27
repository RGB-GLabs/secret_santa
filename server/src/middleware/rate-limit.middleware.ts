import { rateLimit, type RateLimitRequestHandler } from "express-rate-limit";
import { env } from "../config/env.js";

interface RateLimiterOptions {
  windowMs: number;
  limit: number;
  message?: string;
  skipInTest?: boolean;
}

export function createAuthRateLimiter({
  windowMs,
  limit,
  message = "Too many requests, please try again later",
  skipInTest = true,
}: RateLimiterOptions): RateLimitRequestHandler {
  const effectiveLimit = env.NODE_ENV === "development" ? Math.max(limit, 100) : limit;

  return rateLimit({
    windowMs,
    limit: effectiveLimit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => skipInTest && env.NODE_ENV === "test",
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
        errors: [],
      });
    },
  });
}

export const registerLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: "Too many registration attempts, please try again later",
});

export const loginLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  message: "Too many login attempts, please try again later",
});

export const resendVerificationLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: "Too many verification email requests, please try again later",
});

export const passwordResetLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: "Too many password reset requests, please try again later",
});

export const avatarUploadLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: "Too many profile picture uploads, please try again later",
});

// --- Phase 3: Public invitation endpoints (Meazi) ---

export const invitationRateLimit = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: "Too many requests, please try again later",
});

// --- Phase 6: Registration payment status & retry endpoints (Keri) ---

export const registrationPaymentLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: "Too many registration payment requests, please try again later",
});
