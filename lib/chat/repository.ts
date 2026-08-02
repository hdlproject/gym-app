import { database } from "../data/database";
import type { AppSession } from "../auth/session";
import { v2Repository } from "../v2/repository";
import { botRepository } from "../bot/repository";
import { BOT_PARTNER, validPartners } from "./roster";
import { channelNameFor, publishChatMessage } from "./ably";
import type { ChatAction } from "./validation";
import type { ChatDashboard, ChatMessage, ChatPartner } from "./domain";

function requiredDatabase() {
  const sql = database();
  if (!sql) throw new Error("DATABASE_URL is required because chat messages must be persisted");
  return sql;
}

function rowToMessage(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id),
    senderId: String(row.sender_id),
    senderRole: row.sender_role as ChatMessage["senderRole"],
    recipientId: String(row.recipient_id),
    recipientRole: row.recipient_role as ChatMessage["recipientRole"],
    body: String(row.body),
    createdAt: new Date(row.created_at as string).toISOString(),
  };
}

async function resolveManager() {
  const sql = requiredDatabase();
  const [row] = await sql`SELECT linked_id, display_name FROM auth_users WHERE role = 'manager' LIMIT 1`;
  if (!row) throw new Error("No manager account is configured");
  return { id: String(row.linked_id), name: String(row.display_name) };
}

async function resolvePartners(session: AppSession): Promise<ChatPartner[]> {
  const [roster, manager] = await Promise.all([v2Repository.roster(), resolveManager()]);
  return validPartners(session, roster, manager);
}

export const chatRepository = {
  async partners(session: AppSession) {
    return resolvePartners(session);
  },

  async dashboard(session: AppSession): Promise<ChatDashboard> {
    const sql = requiredDatabase();
    const partners = await resolvePartners(session);
    const rooms = await Promise.all(partners.map(async (partner) => {
      const [lastMessage] = await sql`
        SELECT * FROM chat_messages
        WHERE (sender_id = ${session.userId} AND recipient_id = ${partner.id}) OR (sender_id = ${partner.id} AND recipient_id = ${session.userId})
        ORDER BY created_at DESC LIMIT 1
      `;
      const [readRow] = await sql`SELECT last_read_at FROM chat_reads WHERE user_id = ${session.userId} AND partner_id = ${partner.id}`;
      const unread = Boolean(lastMessage) && lastMessage.sender_id === partner.id && (!readRow || new Date(lastMessage.created_at as string) > new Date(readRow.last_read_at as string));
      return {
        id: partner.id,
        role: partner.role,
        name: partner.name,
        lastMessage: lastMessage ? String(lastMessage.body) : null,
        lastMessageAt: lastMessage ? new Date(lastMessage.created_at as string).toISOString() : null,
        unread,
      };
    }));
    rooms.sort((a, b) => (b.lastMessageAt ? Date.parse(b.lastMessageAt) : -1) - (a.lastMessageAt ? Date.parse(a.lastMessageAt) : -1));
    return { role: session.role, userId: session.userId, partners: rooms };
  },

  async thread(session: AppSession, partnerId: string): Promise<ChatMessage[]> {
    const partners = await resolvePartners(session);
    if (!partners.some((partner) => partner.id === partnerId)) throw new Error("Not a valid chat partner");
    const sql = requiredDatabase();
    const rows = await sql`
      SELECT * FROM chat_messages
      WHERE (sender_id = ${session.userId} AND recipient_id = ${partnerId}) OR (sender_id = ${partnerId} AND recipient_id = ${session.userId})
      ORDER BY created_at ASC LIMIT 50
    `;
    return rows.map(rowToMessage);
  },

  async act(input: ChatAction, session: AppSession) {
    const sql = requiredDatabase();
    const partners = await resolvePartners(session);
    const partner = partners.find((item) => item.id === input.partnerId);
    if (!partner) throw new Error("Not a valid chat partner");

    if (input.action === "sendMessage") {
      const id = crypto.randomUUID();
      const [row] = await sql`
        INSERT INTO chat_messages (id, sender_id, sender_role, recipient_id, recipient_role, body)
        VALUES (${id}, ${session.userId}, ${session.role}, ${partner.id}, ${partner.role}, ${input.body})
        RETURNING *
      `;
      const message = rowToMessage(row);
      await publishChatMessage(channelNameFor(session.userId, partner.id), message);
      if (partner.id === BOT_PARTNER.id) {
        const replyBody = await botRepository.respond(input.body);
        const [botRow] = await sql`
          INSERT INTO chat_messages (id, sender_id, sender_role, recipient_id, recipient_role, body)
          VALUES (${crypto.randomUUID()}, ${BOT_PARTNER.id}, 'bot', ${session.userId}, ${session.role}, ${replyBody})
          RETURNING *
        `;
        await publishChatMessage(channelNameFor(session.userId, partner.id), rowToMessage(botRow));
      }
      return message;
    }

    await sql`
      INSERT INTO chat_reads (user_id, partner_id, last_read_at) VALUES (${session.userId}, ${partner.id}, NOW())
      ON CONFLICT (user_id, partner_id) DO UPDATE SET last_read_at = NOW()
    `;
    return { partnerId: partner.id };
  },
};
