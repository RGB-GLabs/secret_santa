import "dotenv/config";
import { defineConfig, env } from "prisma/config";

function normalizeDirectUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has("connect_timeout")) {
      parsed.searchParams.set("connect_timeout", "30");
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Use DIRECT_URL (port 5432) for Prisma CLI operations and migrations
    // so advisory locks bypass Supabase's transaction pooler.
    url: normalizeDirectUrl(env("DIRECT_URL")),
  },
});
