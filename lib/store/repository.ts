import { database } from "../data/database";
import type { AppSession } from "../auth/session";
import type { ManagerStoreData, PortalStoreData, Product, PurchaseRequest, StoreData } from "./domain";
import type { StoreAction } from "./validation";

function requiredDatabase() {
  const sql = database();
  if (!sql) throw new Error("DATABASE_URL is required because store data must be persisted");
  return sql;
}

function rowToProduct(row: Record<string, unknown>): Product {
  return { id: String(row.id), name: String(row.name), description: String(row.description), priceIdr: Number(row.price_idr), stock: Number(row.stock), regularSuggestion: Boolean(row.regular_suggestion), equipmentTags: (row.equipment_tags as string[]) ?? [] };
}

function rowToPurchaseRequest(row: Record<string, unknown>): PurchaseRequest {
  const requesterId = String(row.requester_id);
  return { id: String(row.id), requesterId, requesterName: String(row.requester_name ?? requesterId), requesterRole: row.requester_role as PurchaseRequest["requesterRole"], productId: String(row.product_id), quantity: Number(row.quantity), status: row.status as PurchaseRequest["status"], requestedAt: new Date(row.requested_at as string).toISOString(), decidedAt: row.decided_at ? new Date(row.decided_at as string).toISOString() : null };
}

export const storeRepository = {
  async dashboard(session: AppSession): Promise<StoreData> {
    const sql = requiredDatabase();
    const products = (await sql`SELECT * FROM products ORDER BY name`).map(rowToProduct);
    if (session.role === "manager") {
      const purchaseRequests = (await sql`
        SELECT pr.*, COALESCE(m.name, t.name) AS requester_name FROM purchase_requests pr
        LEFT JOIN members m ON pr.requester_role = 'trainee' AND m.id = pr.requester_id
        LEFT JOIN trainers t ON pr.requester_role = 'trainer' AND t.id = pr.requester_id
        ORDER BY pr.requested_at DESC
      `).map(rowToPurchaseRequest);
      return { role: "manager", products, purchaseRequests } satisfies ManagerStoreData;
    }
    const myPurchaseRequests = (await sql`
      SELECT pr.*, COALESCE(m.name, t.name) AS requester_name FROM purchase_requests pr
      LEFT JOIN members m ON pr.requester_role = 'trainee' AND m.id = pr.requester_id
      LEFT JOIN trainers t ON pr.requester_role = 'trainer' AND t.id = pr.requester_id
      WHERE pr.requester_id = ${session.userId} ORDER BY pr.requested_at DESC
    `).map(rowToPurchaseRequest);
    return { role: session.role, products, myPurchaseRequests } satisfies PortalStoreData;
  },

  async act(input: StoreAction, session: AppSession) {
    const sql = requiredDatabase();
    if (input.action === "createPurchaseRequest") {
      if (session.role !== "trainer" && session.role !== "trainee") throw new Error("Only trainers and trainees can request a purchase");
      const id = crypto.randomUUID();
      await sql`INSERT INTO purchase_requests (id, requester_id, requester_role, product_id, quantity) VALUES (${id}, ${session.userId}, ${session.role}, ${input.productId}, ${input.quantity})`;
      return { id };
    }
    if (input.action === "reviewPurchaseRequest") {
      return sql.begin(async (tx) => {
        const [request] = await tx`SELECT * FROM purchase_requests WHERE id = ${input.id} AND status = 'pending' FOR UPDATE`;
        if (!request) throw new Error("Purchase request not found or already decided");
        if (input.decision === "accepted") {
          const [updated] = await tx`UPDATE products SET stock = stock - ${request.quantity}, updated_at = NOW() WHERE id = ${request.product_id} AND stock >= ${request.quantity} RETURNING id`;
          if (!updated) throw new Error("Not enough stock to accept this request");
        }
        await tx`UPDATE purchase_requests SET status = ${input.decision}, decided_at = NOW() WHERE id = ${input.id}`;
        return { id: input.id };
      });
    }
    if (input.action === "cancelPurchaseRequest") {
      const [cancelled] = await sql`UPDATE purchase_requests SET status = 'cancelled', decided_at = NOW() WHERE id = ${input.id} AND requester_id = ${session.userId} AND status = 'pending' RETURNING id`;
      if (!cancelled) throw new Error("Request not found or already decided");
      return { id: input.id };
    }
    const [updated] = await sql`UPDATE products SET stock = stock + ${input.delta}, updated_at = NOW() WHERE id = ${input.productId} AND stock + ${input.delta} >= 0 RETURNING id`;
    if (!updated) throw new Error("Stock cannot go below zero");
    return { id: input.productId };
  },
};
