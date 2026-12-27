import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const PLACEHOLDER_PREFIX = "YOUR_";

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

const booleanStringSchema = (defaultValue: boolean) =>
  z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((val) => {
      if (val === undefined) return defaultValue;
      if (typeof val === "boolean") return val;
      return val === "true";
    });

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DATABASE_URL: databaseUrlSchema("DATABASE_URL"),
    DIRECT_URL: databaseUrlSchema("DIRECT_URL"),
    FRONTEND_URL: z
      .string()
      .trim()
      .url("FRONTEND_URL must be a valid URL (e.g. http://localhost:5173).")
      .default("http://localhost:5173"),
    APP_URL: z
      .string()
      .trim()
      .url("APP_URL must be a valid URL (e.g. http://localhost:5173).")
      .optional(),
    ADMIN_URL: z
      .string()
      .trim()
      .url("ADMIN_URL must be a valid URL (e.g. http://localhost:5174).")
      .default("http://localhost:5174"),
    CORS_ORIGINS: z.string().trim().optional(),

    // --- Phase 2: Authentication & Security (Mahi) ---
    JWT_ACCESS_SECRET: z
      .string({
        error: "JWT_ACCESS_SECRET is required. Set a strong secret (min 32 chars) in server/.env.",
      })
      .trim()
      .min(32, "JWT_ACCESS_SECRET must be at least 32 characters long.")
      .refine((value) => !value.startsWith(PLACEHOLDER_PREFIX), {
        message:
          "JWT_ACCESS_SECRET is still set to a placeholder value. Replace it in server/.env.",
      }),
    JWT_ACCESS_EXPIRES_IN: z
      .string()
      .trim()
      .regex(
        /^\d+(s|m|h|d)?$/,
        "JWT_ACCESS_EXPIRES_IN must be a valid duration (e.g. 15m, 1h, 900).",
      )
      .default("15m"),
    REFRESH_TOKEN_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    EMAIL_VERIFICATION_EXPIRES_HOURS: z.coerce.number().int().min(1).max(168).default(24),
    PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
    REQUIRE_EMAIL_VERIFICATION: booleanStringSchema(true),

    // --- Phase 2: Email Service (Mahi) ---
    EMAIL_PROVIDER: z.enum(["console", "smtp", "brevo"]).default("console"),
    EMAIL_FROM: z.string().trim().min(3).default("Secret Santa <no-reply@example.com>"),
    BREVO_API_KEY: z.string().trim().optional(),
    SMTP_HOST: z.string().trim().optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: booleanStringSchema(false),
    SMTP_USER: z.string().trim().optional(),
    SMTP_PASS: z.string().optional(),

    // --- Phase 5-6: Sockets, Notifications & Payments (Keri) ---
    SOCKET_CORS_ORIGIN: z.string().trim().default("http://localhost:5173"),
    MAX_RECEIPT_SIZE_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(5 * 1024 * 1024),

    // --- Phase 6: Verify.ET Telebirr Registration Payment (Keri) ---
    REQUIRE_REGISTRATION_PAYMENT: booleanStringSchema(true),
    REGISTRATION_FEE_ETB: z.coerce.number().int().positive().default(30),
    REGISTRATION_PENDING_USER_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
    TELEBIRR_ACCOUNT_NUMBER: z.string().trim().min(4).default("0900000000"),
    TELEBIRR_ACCOUNT_NAME: z.string().trim().min(2).default("Secret Santa Admin"),

    // --- Verify.ET payment verification ---
    VERIFY_ET_API_KEY: z.string().trim().optional(),
    VERIFY_ET_BASE_URL: z
      .string()
      .trim()
      .url("VERIFY_ET_BASE_URL must be a valid URL")
      .default("https://verify.et"),
    VERIFY_ET_WAIT_MS: z.coerce.number().int().min(0).max(8000).default(8000),
    VERIFY_ET_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(30_000),

    // --- Profile Picture Uploads (Cloudinary) ---
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
    CLOUDINARY_API_KEY: z.string().trim().optional(),
    CLOUDINARY_API_SECRET: z.string().trim().optional(),
    CLOUDINARY_AVATAR_FOLDER: z.string().trim().min(1).default("secret-santa/avatars"),
    MAX_AVATAR_SIZE_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(2 * 1024 * 1024),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production" && data.BCRYPT_SALT_ROUNDS < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BCRYPT_SALT_ROUNDS"],
        message: "BCRYPT_SALT_ROUNDS must be at least 10 in production.",
      });
    }

    if (data.EMAIL_PROVIDER === "smtp") {
      if (!data.SMTP_HOST) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SMTP_HOST"],
          message: "SMTP_HOST is required when EMAIL_PROVIDER is set to 'smtp'.",
        });
      }
      if (!data.SMTP_USER) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SMTP_USER"],
          message: "SMTP_USER is required when EMAIL_PROVIDER is set to 'smtp'.",
        });
      }
      if (!data.SMTP_PASS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SMTP_PASS"],
          message: "SMTP_PASS is required when EMAIL_PROVIDER is set to 'smtp'.",
        });
      }
    }

    if (data.EMAIL_PROVIDER === "brevo" && !data.BREVO_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["BREVO_API_KEY"],
        message: "BREVO_API_KEY is required when EMAIL_PROVIDER is set to 'brevo'.",
      });
    }

    if (
      data.NODE_ENV === "production" &&
      data.EMAIL_PROVIDER !== "smtp" &&
      data.EMAIL_PROVIDER !== "brevo"
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["EMAIL_PROVIDER"],
        message: "EMAIL_PROVIDER must be 'smtp' or 'brevo' in production.",
      });
    }
  });

export type EnvConfig = z.infer<typeof envSchema> & {
  APP_URL: string;
};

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

  return {
    ...result.data,
    APP_URL: result.data.APP_URL ?? result.data.FRONTEND_URL,
  };
}

export const env: EnvConfig = parseEnv();
