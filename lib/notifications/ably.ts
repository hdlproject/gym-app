import type { Notification } from "./domain";

export function notificationChannelFor(userId: string) {
  return `notifications:${userId}`;
}

export async function publishNotification(userId: string, notification: Notification) {
  const apiKey = process.env.ABLY_API_KEY;
  if (!apiKey) return;
  try {
    const Ably = await import("ably");
    const rest = new Ably.Rest({ key: apiKey });
    await rest.channels.get(notificationChannelFor(userId)).publish("notification", notification);
  } catch {
    // Best-effort push only — Postgres is authoritative and the client's 15s poll covers a missed event.
  }
}

export async function mintTokenRequest(userId: string) {
  const apiKey = process.env.ABLY_API_KEY;
  if (!apiKey) throw new Error("ABLY_API_KEY is required to mint a notification token");
  const Ably = await import("ably");
  const rest = new Ably.Rest({ key: apiKey });
  return rest.auth.createTokenRequest({ clientId: userId, capability: JSON.stringify({ [notificationChannelFor(userId)]: ["subscribe"] }) });
}
