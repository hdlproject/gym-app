import postgres from "postgres";

type DatabaseClient = ReturnType<typeof postgres>;

declare global {
  var __formDatabase: DatabaseClient | undefined;
}

export function database(): DatabaseClient | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  const client = globalThis.__formDatabase ?? postgres(connectionString, {
    max: 5,
    connect_timeout: 10,
    idle_timeout: 20,
  });

  if (process.env.NODE_ENV !== "production") globalThis.__formDatabase = client;
  return client;
}
