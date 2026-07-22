import { resolve } from "path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: resolve(process.cwd(), ".env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx db/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});

