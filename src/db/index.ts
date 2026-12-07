import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { drizzle as drizzlePool, type NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

function normalizeNeonUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("DATABASE_URL belum dikonfigurasi pada environment variables.");
  }

  try {
    const parsed = new URL(trimmed);
    if (!parsed.searchParams.get("sslmode")) {
      parsed.searchParams.set("sslmode", "require");
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

const globalForDb = globalThis as unknown as {
  __afPool?: Pool;
  __afDb?: NeonDatabase<typeof schema>;
  __afHttpDb?: NeonHttpDatabase<typeof schema>;
};

export function getDb(): NeonDatabase<typeof schema> {
  if (globalForDb.__afDb) {
    return globalForDb.__afDb;
  }

  const connectionString = normalizeNeonUrl(process.env.DATABASE_URL ?? "");
  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  });
  const database = drizzlePool(pool, { schema });

  globalForDb.__afPool = pool;
  globalForDb.__afDb = database;

  return database;
}

/**
 * HTTP-based Neon client (zero WebSocket/SCRAM handshake overhead).
 * Dipakai untuk query baca cepat di Server Components dan cache queries.
 */
export function getReadDb(): NeonHttpDatabase<typeof schema> {
  if (globalForDb.__afHttpDb) {
    return globalForDb.__afHttpDb;
  }

  const connectionString = normalizeNeonUrl(process.env.DATABASE_URL ?? "");
  const sqlClient = neon(connectionString);
  const database = drizzleHttp(sqlClient, { schema });

  globalForDb.__afHttpDb = database;
  return database;
}

export const db = new Proxy({} as NeonDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export const dbRead = new Proxy({} as NeonHttpDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = getReadDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export type DbTransaction = Parameters<Parameters<NeonDatabase<typeof schema>["transaction"]>[0]>[0];
