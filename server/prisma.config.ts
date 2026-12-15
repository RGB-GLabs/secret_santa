import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Temporarily using DATABASE_URL (port 6543 pooler) because DIRECT_URL (port 5432) is blocked.
    // Switch back to env("DIRECT_URL") once network allows port 5432.
    url: env("DATABASE_URL"),
  },
});
