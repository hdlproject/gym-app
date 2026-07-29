import assert from "node:assert/strict";
import test from "node:test";
import { audienceIncludes } from "../lib/notifications/audience.ts";
import { notificationActionSchema } from "../lib/notifications/validation.ts";
import { notificationChannelFor } from "../lib/notifications/ably.ts";

test("audienceIncludes: 'all' matches every role", () => {
  assert.equal(audienceIncludes("trainer", "all"), true);
  assert.equal(audienceIncludes("trainee", "all"), true);
});

test("audienceIncludes: 'trainers' matches only trainer", () => {
  assert.equal(audienceIncludes("trainer", "trainers"), true);
  assert.equal(audienceIncludes("trainee", "trainers"), false);
});

test("audienceIncludes: 'trainees' matches only trainee", () => {
  assert.equal(audienceIncludes("trainee", "trainees"), true);
  assert.equal(audienceIncludes("trainer", "trainees"), false);
});

test("send requires a non-empty body within 2000 chars and a valid audience", () => {
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "hi", audience: "all" }).success, true);
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "", audience: "all" }).success, false);
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "x".repeat(2001), audience: "all" }).success, false);
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "hi", audience: "everyone" }).success, false);
});

test("markRead needs no fields beyond the action", () => {
  assert.equal(notificationActionSchema.safeParse({ action: "markRead" }).success, true);
});

test("unknown action is rejected", () => {
  assert.equal(notificationActionSchema.safeParse({ action: "delete", body: "hi", audience: "all" }).success, false);
});

test("notificationChannelFor scopes a channel to exactly one user", () => {
  assert.equal(notificationChannelFor("trainee_2"), "notifications:trainee_2");
});
