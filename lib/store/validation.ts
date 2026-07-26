import { z } from "zod";

const createPurchaseRequest = z.object({ action: z.literal("createPurchaseRequest"), productId: z.string(), quantity: z.number().int().min(1).max(20) });
const reviewPurchaseRequest = z.object({ action: z.literal("reviewPurchaseRequest"), id: z.string(), decision: z.enum(["accepted", "rejected"]) });
const cancelPurchaseRequest = z.object({ action: z.literal("cancelPurchaseRequest"), id: z.string() });
const adjustStock = z.object({ action: z.literal("adjustStock"), productId: z.string(), delta: z.number().int().refine((value) => value !== 0, "Delta must not be zero") });

export const storeActionSchema = z.discriminatedUnion("action", [createPurchaseRequest, reviewPurchaseRequest, cancelPurchaseRequest, adjustStock]);
export type StoreAction = z.infer<typeof storeActionSchema>;
