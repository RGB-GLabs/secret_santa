import type { NextFunction, Request, Response } from "express";
import { prisma } from "../config/database.js";
import { env } from "../config/env.js";
import type { UserRole } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";
import { verifyAccessToken } from "../utils/jwt.js";

function extractBearerToken(authorizationHeader?: string): string {
  if (!authorizationHeader) {
    throw new AppError("Authentication required", 401);
  }

  const [scheme, token, ...extra] = authorizationHeader.trim().split(/\s+/);

  if (scheme !== "Bearer" || !token || extra.length > 0) {
    throw new AppError("Invalid authorization header format", 401);
  }

  return token;
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        isEmailVerified: true,
        isActive: true,
        registrationPaymentStatus: true,
      },
    });

    if (
      env.REQUIRE_REGISTRATION_PAYMENT &&
      user?.registrationPaymentStatus === "PENDING"
    ) {
      throw new AppError(
        "Please complete the 30 ETB registration payment before accessing your account",
        403,
      );
    }

    if (!user || !user.isActive) {
      throw new AppError("Authentication failed: account is unavailable", 401);
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError("Authentication required", 401));
      return;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      next(new AppError("You do not have permission to perform this action", 403));
      return;
    }

    next();
  };
}
