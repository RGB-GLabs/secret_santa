import rateLimit from "express-rate-limit";

/**
 * Rate limiter for public invitation endpoints.
 * Allows 20 requests per 15 minutes per IP address.
 */
export const invitationRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
    errors: [],
  },
});
