import dns from "dns";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

// Prefer IPv4 DNS resolution so cloud PostgreSQL (Neon) connections do not stall on unreachable IPv6 routes
dns.setDefaultResultOrder("ipv4first");

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
  prismaAdapter: PrismaPg | undefined;
};

// Clean connection URL for pg adapter (remove conflicting sslmode parameter so custom ssl options apply)
const rawUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
if (!rawUrl) {
  throw new Error("Database connection string missing: set DATABASE_URL or POSTGRES_URL.");
}

const cleanUrl = rawUrl.replace(/([?&])sslmode=[^&]+&?/g, "$1").replace(/[?&]$/, "");

const pool =
  globalForPrisma.pgPool ??
  (() => {
    const p = new Pool({
      connectionString: cleanUrl,
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
      ssl: {
        rejectUnauthorized: false,
      },
    });
    p.on("error", (err) => {
      console.error("PostgreSQL pool idle client error:", err.message);
    });
    return p;
  })();

const adapter = globalForPrisma.prismaAdapter ?? new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

globalForPrisma.pgPool = pool;
globalForPrisma.prismaAdapter = adapter;
globalForPrisma.prisma = prisma;
