import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { verifyCookieCsrf } from "../middleware/csrf.middleware.js";
import {
  loginLimiter,
  passwordResetLimiter,
  registerLimiter,
  resendVerificationLimiter,
} from "../middleware/rate-limit.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "../validators/auth.validator.js";

const authRouter = Router();

authRouter.post(
  "/register",
  registerLimiter,
  validateBody(registerSchema),
  authController.register,
);
authRouter.post("/login", loginLimiter, validateBody(loginSchema), authController.login);
authRouter.post("/refresh", verifyCookieCsrf({ requireTokenCookie: true }), authController.refresh);
authRouter.post("/logout", verifyCookieCsrf({ requireTokenCookie: false }), authController.logout);
authRouter.post("/logout-all", authenticate, authController.logoutAll);

authRouter.post("/verify-email", validateBody(verifyEmailSchema), authController.verifyEmail);
authRouter.post(
  "/resend-verification",
  resendVerificationLimiter,
  validateBody(resendVerificationSchema),
  authController.resendVerification,
);

authRouter.post(
  "/forgot-password",
  passwordResetLimiter,
  validateBody(forgotPasswordSchema),
  authController.forgotPassword,
);
authRouter.post(
  "/reset-password",
  passwordResetLimiter,
  validateBody(resetPasswordSchema),
  authController.resetPassword,
);

export default authRouter;
