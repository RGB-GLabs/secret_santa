import { AppError } from "./app-error.js";

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

/**
 * Parses one or more comma-separated allowed origins and strips trailing slashes
 * so browser `Origin` headers match even if deployment env vars end with `/`.
 */
export function parseAllowedOrigins(...sources: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  for (const source of sources) {
    if (!source) continue;
    for (const part of source.split(",")) {
      const normalized = normalizeOrigin(part);
      if (normalized) {
        seen.add(normalized);
      }
    }
  }
  return Array.from(seen);
}

export function createOriginValidator(allowedOrigins: string[]) {
  const allowedSet = new Set(allowedOrigins.map(normalizeOrigin));
  return (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void,
  ): void => {
    if (!origin) {
      callback(null, true);
      return;
    }
    if (allowedSet.has(normalizeOrigin(origin))) {
      callback(null, true);
      return;
    }
    callback(new AppError(`Origin ${origin} is not allowed by CORS`, 403), false);
  };
}
