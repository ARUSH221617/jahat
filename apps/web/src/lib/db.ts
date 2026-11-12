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

  // Set connection pool limit to prevent exhaustion on Supavisor (e.g. max clients)
  if (!connectionString.includes("connection_limit=")) {
    connectionString += connectionString.includes("?")
      ? "&connection_limit=5"
      : "?connection_limit=5";
  }

  // Set connect_timeout (30s) to allow sufficient time for TLS handshake over high-latency / remote pooler connections
  if (!connectionString.includes("connect_timeout=")) {
    connectionString += connectionString.includes("?")
      ? "&connect_timeout=30"
      : "?connect_timeout=30";
  }

  // Set pool_timeout (30s) to allow queued queries sufficient wait time
  if (!connectionString.includes("pool_timeout=")) {
    connectionString += connectionString.includes("?")
      ? "&pool_timeout=30"
      : "?pool_timeout=30";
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
