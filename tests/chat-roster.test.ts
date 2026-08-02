import assert from "node:assert/strict";
import test from "node:test";
import { validPartners } from "../lib/chat/roster.ts";
import { chatActionSchema } from "../lib/chat/validation.ts";
import { channelNameFor, capabilityFor } from "../lib/chat/ably.ts";

const manager = { id: "manager_demo", name: "Manager" };
const roster = {
  trainers: [
    { id: "trainer_maya", name: "Maya Kusuma" },
    { id: "trainer_bima", name: "Bima Pratama" },
  ],
  trainees: [
    { id: "member_demo", name: "Alex Rivera", trainerId: "trainer_maya" },
    { id: "member_new", name: "New Trainee", trainerId: null },
  ],
};

test("manager can chat every trainer and every trainee", () => {
  const partners = validPartners({ userId: "manager_demo", role: "manager" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id).toSorted(), ["bot_assistant", "member_demo", "member_new", "trainer_bima", "trainer_maya"]);
});

test("trainer can chat all trainers (not self), only their own trainees, and the manager", () => {
  const partners = validPartners({ userId: "trainer_maya", role: "trainer" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id).toSorted(), ["bot_assistant", "manager_demo", "member_demo", "trainer_bima"]);
});

test("trainee can chat their assigned trainer and the manager", () => {
  const partners = validPartners({ userId: "member_demo", role: "trainee" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id).toSorted(), ["bot_assistant", "manager_demo", "trainer_maya"]);
});

test("trainee with no assigned trainer yet can only chat the manager", () => {
  const partners = validPartners({ userId: "member_new", role: "trainee" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id), ["bot_assistant", "manager_demo"]);
});

test("sendMessage requires a non-empty body within 2000 chars", () => {
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", partnerId: "trainer_maya", body: "hi" }).success, true);
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", partnerId: "trainer_maya", body: "" }).success, false);
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", partnerId: "trainer_maya", body: "x".repeat(2001) }).success, false);
});

test("sendMessage and markRead both require a partnerId", () => {
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", body: "hi" }).success, false);
  assert.equal(chatActionSchema.safeParse({ action: "markRead", partnerId: "trainer_maya" }).success, true);
  assert.equal(chatActionSchema.safeParse({ action: "markRead" }).success, false);
});

test("unknown action is rejected", () => {
  assert.equal(chatActionSchema.safeParse({ action: "deleteMessage", partnerId: "trainer_maya" }).success, false);
});

test("channelNameFor is symmetric regardless of argument order", () => {
  assert.equal(channelNameFor("trainer_maya", "member_demo"), channelNameFor("member_demo", "trainer_maya"));
  assert.equal(channelNameFor("a", "b"), "chat:a:b");
});

test("capabilityFor grants subscribe-only access scoped to the caller's own channels", () => {
  const capability = capabilityFor("member_demo", ["trainer_maya", "manager_demo"]);
  assert.deepEqual(Object.keys(capability).toSorted(), [channelNameFor("member_demo", "manager_demo"), channelNameFor("member_demo", "trainer_maya")].toSorted());
  assert.deepEqual(capability[channelNameFor("member_demo", "trainer_maya")], ["subscribe"]);
});
