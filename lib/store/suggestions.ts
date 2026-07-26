import type { Product } from "./domain";
import { exerciseCatalog } from "../v3b/catalog.ts";

export function regularSuggestions(products: Product[]): Product[] {
  return products.filter((product) => product.regularSuggestion);
}

export function specificSuggestions(products: Product[], exerciseIds: string[]): Product[] {
  const equipmentIds = new Set(exerciseIds.map((exerciseId) => exerciseCatalog.find((item) => item.id === exerciseId)?.equipmentId).filter((value): value is string => Boolean(value)));
  if (!equipmentIds.size) return [];
  return products.filter((product) => product.equipmentTags.some((tag) => equipmentIds.has(tag)));
}
