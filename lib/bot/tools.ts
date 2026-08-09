import { database } from "../data/database.ts";
import { exerciseCatalog } from "../v3b/catalog.ts";

export function exerciseLookup(query: string) {
  const q = query.toLowerCase();
  return exerciseCatalog
    .filter((item) => item.name.toLowerCase().includes(q) || item.id.includes(q))
    .slice(0, 5)
    .map((item) => ({ name: item.name, equipment: item.equipmentId, purposes: item.purposes, minExperience: item.minExperience, muscles: item.muscles, howTo: item.howTo }));
}

export async function productSearch(query: string) {
  const sql = database();
  if (!sql) return [];
  const q = `%${query.toLowerCase()}%`;
  const rows = await sql`SELECT name, description, price_idr, stock FROM products WHERE lower(name) LIKE ${q} OR lower(description) LIKE ${q} LIMIT 5`;
  return rows.map((row) => ({ name: String(row.name), description: String(row.description), priceIdr: Number(row.price_idr), stock: Number(row.stock) }));
}
