import type { ChatMessage } from "./domain";

export function channelNameFor(userA: string, userB: string) {
  return `chat:${[userA, userB].toSorted().join(":")}`;
}

export function capabilityFor(userId: string, partnerIds: string[]): Record<string, string[]> {
  const capability: Record<string, string[]> = {};
  for (const partnerId of partnerIds) capability[channelNameFor(userId, partnerId)] = ["subscribe"];
  return capability;
}

export async function publishChatMessage(channel: string, message: ChatMessage) {
  const apiKey = process.env.ABLY_API_KEY;
  if (!apiKey) return;
  try {
    const Ably = await import("ably");
    const rest = new Ably.Rest({ key: apiKey });
    await rest.channels.get(channel).publish("message", message);
  } catch {
    // Best-effort push only — Postgres is authoritative and the client's 15s poll covers a missed event.
  }
}

export async function mintTokenRequest(userId: string, partnerIds: string[]) {
  const apiKey = process.env.ABLY_API_KEY;
  if (!apiKey) throw new Error("ABLY_API_KEY is required to mint a chat token");
  const Ably = await import("ably");
  const rest = new Ably.Rest({ key: apiKey });
  return rest.auth.createTokenRequest({ clientId: userId, capability: JSON.stringify(capabilityFor(userId, partnerIds)) });
}
