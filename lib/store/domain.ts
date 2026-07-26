export type Product = {
  id: string;
  name: string;
  description: string;
  priceIdr: number;
  stock: number;
  regularSuggestion: boolean;
  equipmentTags: string[];
};

export type PurchaseRequestStatus = "pending" | "accepted" | "rejected" | "cancelled";

export type PurchaseRequest = {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterRole: "trainer" | "trainee";
  productId: string;
  quantity: number;
  status: PurchaseRequestStatus;
  requestedAt: string;
  decidedAt: string | null;
};

export type ManagerStoreData = { role: "manager"; products: Product[]; purchaseRequests: PurchaseRequest[] };
export type PortalStoreData = { role: "trainer" | "trainee"; products: Product[]; myPurchaseRequests: PurchaseRequest[] };
export type StoreData = ManagerStoreData | PortalStoreData;
