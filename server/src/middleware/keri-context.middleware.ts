import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

export interface AuthenticatedActor {
  id: string;
  email: string;
  role: "participant" | "admin";
  fullName?: string;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthenticatedActor;
  }
}

interface TokenPayload {
  sub: string;
  email: string;
  role: "participant" | "admin";
  fullName?: string;
  exp: number;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

/**
 * Signs a compact HS256 bearer token compatible with Keri's HTTP and Socket.IO
 * auth verification until Mahi's Phase 2 JWT middleware is merged.
 */
export function signActorToken(
  actor: AuthenticatedActor,
  expiresInSeconds = 3600,
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload: TokenPayload = {
    sub: actor.id,
    email: actor.email,
    role: actor.role,
    ...(actor.fullName ? { fullName: actor.fullName } : {}),
    exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const data = `${header}.${encodedPayload}`;
  const sig = crypto
    .createHmac("sha256", env.JWT_ACCESS_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyActorToken(token: string): AuthenticatedActor {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new AppError("Invalid authentication token", 401);
  }
  const [header, encodedPayload, signature] = parts;
  const expectedSig = crypto
    .createHmac("sha256", env.JWT_ACCESS_SECRET)
    .update(`${header}.${encodedPayload}`)
    .digest("base64url");

  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    throw new AppError("Invalid authentication token", 401);
  }

  let parsed: TokenPayload;
  try {
    parsed = JSON.parse(base64UrlDecode(encodedPayload)) as TokenPayload;
  } catch {
    throw new AppError("Malformed authentication token", 401);
  }

  if (!parsed.sub || !parsed.email || !parsed.exp) {
    throw new AppError("Invalid authentication token payload", 401);
  }
  if (parsed.exp < Math.floor(Date.now() / 1000)) {
    throw new AppError("Authentication token has expired", 401);
  }

  return {
    id: parsed.sub,
    email: parsed.email,
    role: parsed.role ?? "participant",
    ...(parsed.fullName ? { fullName: parsed.fullName } : {}),
  };
}

/**
 * Auth guard used by Keri's Phase 5-6 routes.
 * Respects `req.user` if Mahi's auth middleware already ran upstream;
 * otherwise validates the `Authorization: Bearer <token>` header.
 */
export function requireKeriAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.user?.id) {
    next();
    return;
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(new AppError("Authentication required", 401));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    next(new AppError("Authentication required", 401));
    return;
  }

  try {
    req.user = verifyActorToken(token);
    next();
  } catch (err) {
    next(err);
  }
}
