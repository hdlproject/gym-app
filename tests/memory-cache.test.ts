import assert from "node:assert/strict";
import test from "node:test";
import { MemoryCache } from "../lib/cache/memory-cache.ts";

test("stores and retrieves a typed value", async () => {
  const cache = new MemoryCache();
  await cache.set("profile", { name: "Alex" });
  assert.deepEqual(await cache.get("profile"), { name: "Alex" });
  assert.equal(await cache.ttl("profile"), -1);
});

test("matches Redis missing and deletion semantics", async () => {
  const cache = new MemoryCache();
  assert.equal(await cache.get("missing"), null);
  assert.equal(await cache.ttl("missing"), -2);
  await cache.set("key", 1);
  assert.equal(await cache.del("key"), 1);
  assert.equal(await cache.del("key"), 0);
});

test("expires keys", async () => {
  const cache = new MemoryCache();
  await cache.set("short", true, 0);
  assert.equal(await cache.get("short"), null);
  assert.equal(await cache.exists("short"), false);
});
