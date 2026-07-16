import type { Cache } from "./cache";

type Entry = { value: unknown; expiresAt: number | null };

export class MemoryCache implements Cache {
  private readonly entries = new Map<string, Entry>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return null;
    }
    return entry.value as T;
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    this.entries.set(key, {
      value,
      expiresAt: ttlSeconds === undefined ? null : Date.now() + ttlSeconds * 1000,
    });
  }

  async del(key: string): Promise<number> {
    return this.entries.delete(key) ? 1 : 0;
  }

  async exists(key: string): Promise<boolean> {
    return (await this.get(key)) !== null;
  }

  async expire(key: string, ttlSeconds: number): Promise<boolean> {
    const entry = this.entries.get(key);
    if (!entry || (entry.expiresAt !== null && entry.expiresAt <= Date.now())) {
      this.entries.delete(key);
      return false;
    }
    entry.expiresAt = Date.now() + ttlSeconds * 1000;
    return true;
  }

  async ttl(key: string): Promise<number> {
    const entry = this.entries.get(key);
    if (!entry) return -2;
    if (entry.expiresAt === null) return -1;
    const seconds = Math.ceil((entry.expiresAt - Date.now()) / 1000);
    if (seconds <= 0) {
      this.entries.delete(key);
      return -2;
    }
    return seconds;
  }
}

declare global {
  var __formCache: MemoryCache | undefined;
}

export const cache = globalThis.__formCache ?? new MemoryCache();
if (process.env.NODE_ENV !== "production") globalThis.__formCache = cache;
