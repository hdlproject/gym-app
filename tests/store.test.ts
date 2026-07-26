import assert from "node:assert/strict";
import test from "node:test";
import { regularSuggestions, specificSuggestions } from "../lib/store/suggestions.ts";
import { storeActionSchema } from "../lib/store/validation.ts";
import type { Product } from "../lib/store/domain.ts";

const products: Product[] = [
  { id: "whey", name: "Whey Protein", description: "", priceIdr: 350000, stock: 10, regularSuggestion: true, equipmentTags: [] },
  { id: "gloves", name: "Lifting Gloves", description: "", priceIdr: 120000, stock: 5, regularSuggestion: false, equipmentTags: ["dumbbell"] },
  { id: "straps", name: "Lifting Straps", description: "", priceIdr: 90000, stock: 5, regularSuggestion: false, equipmentTags: ["barbell"] },
  { id: "mat", name: "Yoga Mat", description: "", priceIdr: 150000, stock: 5, regularSuggestion: false, equipmentTags: ["mat"] },
];

test("regularSuggestions returns only products flagged for recurring purchase", () => {
  assert.deepEqual(regularSuggestions(products).map((p) => p.id), ["whey"]);
});

test("specificSuggestions matches products by exercise equipment", () => {
  assert.deepEqual(specificSuggestions(products, ["goblet_squat"]).map((p) => p.id), ["gloves"]);
  assert.deepEqual(specificSuggestions(products, ["barbell_squat"]).map((p) => p.id), ["straps"]);
  assert.deepEqual(specificSuggestions(products, []), []);
  assert.deepEqual(specificSuggestions(products, ["unknown_exercise"]), []);
});

test("createPurchaseRequest requires a bounded positive quantity", () => {
  assert.equal(storeActionSchema.safeParse({ action: "createPurchaseRequest", productId: "whey", quantity: 1 }).success, true);
  assert.equal(storeActionSchema.safeParse({ action: "createPurchaseRequest", productId: "whey", quantity: 20 }).success, true);
  assert.equal(storeActionSchema.safeParse({ action: "createPurchaseRequest", productId: "whey", quantity: 0 }).success, false);
  assert.equal(storeActionSchema.safeParse({ action: "createPurchaseRequest", productId: "whey", quantity: 21 }).success, false);
});

test("reviewPurchaseRequest only accepts accepted or rejected decisions", () => {
  assert.equal(storeActionSchema.safeParse({ action: "reviewPurchaseRequest", id: "req1", decision: "accepted" }).success, true);
  assert.equal(storeActionSchema.safeParse({ action: "reviewPurchaseRequest", id: "req1", decision: "pending" }).success, false);
});

test("cancelPurchaseRequest requires an id", () => {
  assert.equal(storeActionSchema.safeParse({ action: "cancelPurchaseRequest", id: "req1" }).success, true);
  assert.equal(storeActionSchema.safeParse({ action: "cancelPurchaseRequest" }).success, false);
});

test("adjustStock rejects a zero delta", () => {
  assert.equal(storeActionSchema.safeParse({ action: "adjustStock", productId: "whey", delta: 3 }).success, true);
  assert.equal(storeActionSchema.safeParse({ action: "adjustStock", productId: "whey", delta: -1 }).success, true);
  assert.equal(storeActionSchema.safeParse({ action: "adjustStock", productId: "whey", delta: 0 }).success, false);
});
