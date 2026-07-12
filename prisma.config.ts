import { resolve } from "path";
import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

config({ path: resolve(process.cwd(), ".env.local") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx db/seed.ts",
  },
  datasource: {
    url:
      env("DIRECT_URL") ||
      env("POSTGRES_URL_NON_POOLING") ||
      env("DATABASE_URL") ||
      env("POSTGRES_PRISMA_URL"),
  },
});

