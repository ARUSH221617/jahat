import { PrismaClient } from "@prisma/client";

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

  // If connecting to Supabase transaction pooler (port 6543), ensure pgbouncer=true is set
  if (connectionString.includes(":6543") && !connectionString.includes("pgbouncer=true")) {
    connectionString += connectionString.includes("?")
      ? "&pgbouncer=true"
      : "?pgbouncer=true";
  }

  // Prevent connection pool exhaustion on Supavisor/PgBouncer (e.g. EMAXCONNSESSION max clients: 15)
  // by capping Prisma engine connection limit if not explicitly defined.
  if (!connectionString.includes("connection_limit=")) {
    connectionString += connectionString.includes("?")
      ? "&connection_limit=5"
      : "?connection_limit=5";
  }

  if (!connectionString.includes("pool_timeout=")) {
    connectionString += connectionString.includes("?")
      ? "&pool_timeout=10"
      : "?pool_timeout=10";
  }
}

const isProduction = process.env.NODE_ENV === "production";

/**
 * The Prisma Client instance for database interactions.
 * Reuses the existing connection across invocations to prevent connection leaks.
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
    log: isProduction ? ["error", "warn"] : ["error", "warn"],
  });

globalForPrisma.prisma = db;
