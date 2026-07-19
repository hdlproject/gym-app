import { cache } from "../cache/memory-cache.ts";
import { database } from "./database.ts";

const cacheKey = (key: string) => `app_state:${key}`;

function clone<T>(value: T): T {
  return structuredClone(value);
}

function requiredDatabase() {
  const sql = database();
  if (!sql) throw new Error("DATABASE_URL is required because app state must be persisted");
  return sql;
}

export async function readAppState<T>(key: string, seed: T): Promise<T> {
  const cached = await cache.get<T>(cacheKey(key));
  if (cached) return clone(cached);

  const sql = requiredDatabase();
  const row = (await sql`SELECT value FROM app_state WHERE key = ${key} LIMIT 1`)[0] as { value: T } | undefined;
  if (row) {
    await cache.set(cacheKey(key), row.value, 60);
    return clone(row.value);
  }

  await sql`INSERT INTO app_state (key, value) VALUES (${key}, ${sql.json(seed as never)}) ON CONFLICT (key) DO NOTHING`;
  await cache.set(cacheKey(key), seed, 60);
  return clone(seed);
}

export async function writeAppState<T>(key: string, value: T): Promise<T> {
  const sql = requiredDatabase();
  await sql`
    INSERT INTO app_state (key, value, updated_at)
    VALUES (${key}, ${sql.json(value as never)}, NOW())
    ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value,
        updated_at = NOW()
  `;
  await cache.set(cacheKey(key), value, 60);
  return clone(value);
}
