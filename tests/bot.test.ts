import assert from "node:assert/strict";
import test from "node:test";
import { exerciseLookup, productSearch } from "../lib/bot/tools.ts";
import { ConfiguredBotProvider } from "../lib/bot/provider.ts";

test("exerciseLookup finds a real catalog entry by substring", () => {
  const results = exerciseLookup("squat");
  assert.ok(results.length > 0);
  assert.ok(results.every((item) => item.name.toLowerCase().includes("squat")));
});

test("productSearch returns an empty list instead of throwing when no database is configured", async () => {
  assert.deepEqual(await productSearch("whey"), []);
});

test("bot provider falls back to a decline reply when unconfigured", async () => {
  const provider = new ConfiguredBotProvider(undefined, undefined);
  assert.equal(await provider.respond("hi"), "I'm not sure about that one — ask your trainer!");
});
