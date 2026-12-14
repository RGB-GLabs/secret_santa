import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const PLACEHOLDER_PREFIX = "YOUR_SUPABASE_";

function isPostgresConnectionString(value: string): boolean {
  if (!value || value.startsWith(PLACEHOLDER_PREFIX)) {
    return false;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "postgres:" || parsed.protocol === "postgresql:";
  } catch {
    return false;
  }
}

const databaseUrlSchema = (name: "DATABASE_URL" | "DIRECT_URL") =>
  z
    .string({
      error: `${name} is required. Provide your Supabase PostgreSQL connection string in server/.env.`,
    })
    .trim()
    .min(
      1,
      `${name} cannot be empty. Provide your Supabase PostgreSQL connection string in server/.env.`,
    )
    .refine((value) => !value.startsWith(PLACEHOLDER_PREFIX), {
      message: `${name} is still set to a placeholder value. Replace it with your actual Supabase PostgreSQL connection string in server/.env.`,
    })
    .refine(isPostgresConnectionString, {
      message: `${name} must be a valid PostgreSQL connection string (postgresql:// or postgres://).`,
    });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: databaseUrlSchema("DATABASE_URL"),
  DIRECT_URL: databaseUrlSchema("DIRECT_URL"),
  FRONTEND_URL: z
    .string()
    .trim()
    .url("FRONTEND_URL must be a valid URL (e.g. http://localhost:5173).")
    .default("http://localhost:5173"),

  // --- Phase 5-6 (Keri) ---
  SOCKET_CORS_ORIGIN: z.string().trim().optional(),
  SMTP_HOST: z.string().trim().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().trim().optional(),
  SMTP_PASS: z.string().trim().optional(),
  EMAIL_FROM: z
    .string()
    .trim()
    .default("Secret Santa <noreply@secretsanta.local>"),
  PAYMENT_PROVIDER: z.string().trim().default("Payo"),
  PAYMENT_WEBHOOK_SECRET: z.string().trim().optional(),
  MAX_RECEIPT_SIZE_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .default(5 * 1024 * 1024),
  JWT_ACCESS_SECRET: z
    .string()
    .trim()
    .default("dev-secret-santa-keri-local-signing-key"),
});

export type EnvConfig = z.infer<typeof envSchema>;

/**
 * Validates environment variables without exposing secret values in error messages.
 */
export function parseEnv(rawEnv: Record<string, string | undefined> = process.env): EnvConfig {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => {
        const key = issue.path.join(".") || "ENV";
        return `  - ${key}: ${issue.message}`;
      })
      .join("\n");

    throw new Error(
      `Invalid or missing environment configuration:\n${details}\n\nCheck server/.env against server/.env.example.`,
    );
  }

  return result.data;
}

export const env: EnvConfig = parseEnv();
