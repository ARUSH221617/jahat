import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { parse } from "pg-connection-string";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL;

if (connectionString) {
  // Normalize localhost to 127.0.0.1 to avoid Windows IPv6 resolution issues with PostgreSQL
  if (connectionString.includes("@localhost:")) {
    connectionString = connectionString.replace("@localhost:", "@127.0.0.1:");
  }

  // Prevent pg-connection-string v3 migration warning for sslmode
  if (
    connectionString.includes("sslmode=require") &&
    !connectionString.includes("uselibpqcompat=")
  ) {
    connectionString += connectionString.includes("?")
      ? "&uselibpqcompat=true"
      : "?uselibpqcompat=true";
  }
}

const config: any = connectionString ? parse(connectionString) : {};
if (config.ssl) {
  config.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(config);
pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL pool client", err);
});
const adapter = new PrismaPg(pool);

/**
 * The Prisma Client instance for database interactions.
 * In non-production environments, it reuses the existing connection to prevent multiple instances.
 */
export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: connectionString
      ? {
          db: {
            url: connectionString,
          },
        }
      : undefined,
    log: ["query"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
