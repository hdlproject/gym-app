import { z } from "zod";

const sendMessage = z.object({ action: z.literal("sendMessage"), partnerId: z.string().min(1), body: z.string().min(1).max(2000) });
const markRead = z.object({ action: z.literal("markRead"), partnerId: z.string().min(1) });

export const chatActionSchema = z.discriminatedUnion("action", [sendMessage, markRead]);
export type ChatAction = z.infer<typeof chatActionSchema>;
