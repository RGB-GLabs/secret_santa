import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Use DIRECT_URL (port 5432) for Prisma CLI operations and migrations
    // so advisory locks bypass Supabase's connection pooler.
    url: env("DIRECT_URL"),
  },
});
