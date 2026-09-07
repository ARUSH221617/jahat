import { resolve } from "path";
import { config } from "dotenv";
// @ts-ignore
import { defineConfig as prismaDefineConfig } from "prisma/config";

const defineConfig = (typeof prismaDefineConfig === "function" ? prismaDefineConfig : (config: any) => config) as any;
import fs from "fs";

// Load .env.local first if exists, otherwise fallback to .env
const envLocalPath = resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  config({ path: envLocalPath });
} else {
  config({ path: resolve(process.cwd(), ".env") });
}

export default defineConfig({
  schema: resolve(process.cwd(), "../../server/core-api/prisma/schema.prisma"),
  migrations: {
    seed: "tsx db/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
