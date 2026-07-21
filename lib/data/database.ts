import postgres from "postgres";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type DatabaseClient = ReturnType<typeof postgres>;

declare global {
  var __formDatabase: DatabaseClient | undefined;
}

function resolveConnectionString(): string | undefined {
  try {
    const hyperdrive = (getCloudflareContext().env as { HYPERDRIVE?: { connectionString: string } }).HYPERDRIVE;
    if (hyperdrive) return hyperdrive.connectionString;
  } catch {
    // Not running on Cloudflare (local dev, Vercel) — fall through to DATABASE_URL.
  }
  return process.env.DATABASE_URL;
}

export function database(): DatabaseClient | null {
  const connectionString = resolveConnectionString();
  if (!connectionString) return null;

  const client = globalThis.__formDatabase ?? postgres(connectionString, {
    max: 5,
    connect_timeout: 10,
    idle_timeout: 20,
  });

  if (process.env.NODE_ENV !== "production") globalThis.__formDatabase = client;
  return client;
}
