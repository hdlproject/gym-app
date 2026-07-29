import { z } from "zod";

const send = z.object({ action: z.literal("send"), body: z.string().min(1).max(2000), audience: z.enum(["all", "trainers", "trainees"]) });
const markRead = z.object({ action: z.literal("markRead") });

export const notificationActionSchema = z.discriminatedUnion("action", [send, markRead]);
export type NotificationAction = z.infer<typeof notificationActionSchema>;
