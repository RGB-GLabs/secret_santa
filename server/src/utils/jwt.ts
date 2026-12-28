import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { UserRole } from "../generated/prisma/client.js";
import { AppError } from "./app-error.js";

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: UserRole;
  type: "access";
}

export function signAccessToken(userId: string, role: UserRole): string {
  const options: SignOptions = {
    algorithm: "HS256",
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
    subject: userId,
  };

  return jwt.sign({ role, type: "access" }, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
    });

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.sub !== "string" ||
      decoded.sub.length === 0 ||
      decoded.type !== "access" ||
      (decoded.role !== "USER" && decoded.role !== "ADMIN")
    ) {
      throw new AppError("Invalid access token", 401);
    }

    return decoded as AccessTokenPayload;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError("Access token has expired", 401);
    }

    throw new AppError("Invalid access token", 401);
  }
}
