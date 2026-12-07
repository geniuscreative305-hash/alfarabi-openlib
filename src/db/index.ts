import { Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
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
};

export function getDb(): NeonDatabase<typeof schema> {
  if (globalForDb.__afDb) {
    return globalForDb.__afDb;
  }

  const connectionString = normalizeNeonUrl(process.env.DATABASE_URL ?? "");
  const pool = new Pool({ connectionString });
  const database = drizzle(pool, { schema });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__afPool = pool;
    globalForDb.__afDb = database;
  }

  return database;
}

export const db = new Proxy({} as NeonDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export type DbTransaction = Parameters<Parameters<NeonDatabase<typeof schema>["transaction"]>[0]>[0];

