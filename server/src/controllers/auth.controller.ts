import type { Request, Response } from "express";
import { REFRESH_COOKIE_NAME } from "../middleware/csrf.middleware.js";
import * as authService from "../services/auth.service.js";
import { sendSuccess } from "../utils/api-response.js";
import { AppError } from "../utils/app-error.js";
import { clearSessionCookies, setSessionCookies } from "../utils/cookies.js";
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResendVerificationInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from "../validators/auth.validator.js";

export async function register(req: Request, res: Response): Promise<void> {
  const result = await authService.registerUser(req.body as RegisterInput);
  const message =
    result.registrationStatus === "PENDING_PAYMENT"
      ? "Registration initiated. Send 30 ETB via Telebirr and submit your transaction ID for admin verification."
      : "Registration successful. Please verify your email address to activate login.";

  sendSuccess(res, 201, message, result);
}

export async function login(req: Request, res: Response): Promise<void> {
  const session = await authService.loginUser(req.body as LoginInput);

  const csrfToken = setSessionCookies(res, session.refreshToken, session.refreshTokenExpiresAt);

  sendSuccess(res, 200, "Login successful", {
    user: session.user,
    accessToken: session.accessToken,
    csrfToken,
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
  const rawRefreshToken = cookies[REFRESH_COOKIE_NAME];

  const session = await authService.refreshUserSession(rawRefreshToken);

  const csrfToken = setSessionCookies(res, session.refreshToken, session.refreshTokenExpiresAt);

  sendSuccess(res, 200, "Token refreshed successfully", {
    user: session.user,
    accessToken: session.accessToken,
    csrfToken,
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
  const rawRefreshToken = cookies[REFRESH_COOKIE_NAME];

  await authService.logoutSession(rawRefreshToken);
  clearSessionCookies(res);

  sendSuccess(res, 200, "Logged out successfully", null);
}

export async function logoutAll(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  await authService.logoutAllSessions(req.user.id);
  clearSessionCookies(res);

  sendSuccess(res, 200, "Logged out from all sessions successfully", null);
}

export async function verifyEmail(req: Request, res: Response): Promise<void> {
  const { token } = req.body as VerifyEmailInput;

  await authService.verifyEmailToken(token);

  sendSuccess(res, 200, "Email verified successfully", null);
}

export async function resendVerification(req: Request, res: Response): Promise<void> {
  const { email } = req.body as ResendVerificationInput;

  await authService.resendVerificationEmail(email);

  sendSuccess(
    res,
    200,
    "If an unverified account exists for this email, a verification link has been sent.",
    null,
  );
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  await authService.requestPasswordReset(req.body as ForgotPasswordInput);

  sendSuccess(
    res,
    200,
    "If an account exists for this email, a password reset link has been sent.",
    null,
  );
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  await authService.resetUserPassword(req.body as ResetPasswordInput);
  clearSessionCookies(res);

  sendSuccess(res, 200, "Password reset successful. Please log in with your new password.", null);
}
