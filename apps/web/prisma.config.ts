import { resolve } from "path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";
import fs from "fs";

// Load .env.local first if exists, otherwise fallback to .env
const envLocalPath = resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  config({ path: envLocalPath });
} else {
  config({ path: resolve(process.cwd(), ".env") });
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx db/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
