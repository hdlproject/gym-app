import assert from "node:assert/strict";
import test from "node:test";
import { membershipSchema } from "../lib/validation.ts";

test("recurring memberships require a monthly or yearly billing cycle", () => {
  assert.equal(membershipSchema.safeParse({ plan: "Unlimited", billing: "monthly" }).success, true);
  assert.equal(membershipSchema.safeParse({ plan: "Unlimited + Coach", billing: "yearly" }).success, true);
  assert.equal(membershipSchema.safeParse({ plan: "Unlimited" }).success, false);
});

test("pay per visit is one-time and rejects recurring billing", () => {
  assert.equal(membershipSchema.safeParse({ plan: "Pay per visit" }).success, true);
  assert.equal(membershipSchema.safeParse({ plan: "Pay per visit", billing: "monthly" }).success, false);
  assert.equal(membershipSchema.safeParse({ plan: "Pay per visit", billing: "yearly" }).success, false);
});
