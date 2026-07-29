import { database } from "../data/database";
import type { AppSession } from "../auth/session";
import { v2Repository } from "../v2/repository";
import { audienceIncludes } from "./audience";
import { publishNotification } from "./ably";
import type { NotificationAction } from "./validation";
import type { ManagerNotificationData, Notification, NotificationDashboard, PortalNotificationData } from "./domain";

function requiredDatabase() {
  const sql = database();
  if (!sql) throw new Error("DATABASE_URL is required because notifications must be persisted");
  return sql;
}

function rowToNotification(row: Record<string, unknown>): Notification {
  return {
    id: String(row.id),
    body: String(row.body),
    audience: row.audience as Notification["audience"],
    senderId: String(row.sender_id),
    createdAt: new Date(row.created_at as string).toISOString(),
  };
}

export const notificationRepository = {
  async dashboard(session: AppSession): Promise<NotificationDashboard> {
    const sql = requiredDatabase();
    if (session.role === "manager") {
      const rows = await sql`SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50`;
      const sent: ManagerNotificationData = { role: "manager", sent: rows.map(rowToNotification) };
      return sent;
    }
    const roleAudience = session.role === "trainer" ? "trainers" : "trainees";
    const rows = await sql`SELECT * FROM notifications WHERE audience = 'all' OR audience = ${roleAudience} ORDER BY created_at DESC LIMIT 20`;
    const [readRow] = await sql`SELECT last_read_at FROM notification_reads WHERE user_id = ${session.userId}`;
    const items = rows.map(rowToNotification).map((item) => ({
      ...item,
      unread: !readRow || new Date(item.createdAt) > new Date(readRow.last_read_at as string),
    }));
    const portal: PortalNotificationData = { role: session.role, userId: session.userId, items, unreadCount: items.filter((item) => item.unread).length };
    return portal;
  },

  async act(input: NotificationAction, session: AppSession) {
    const sql = requiredDatabase();
    if (input.action === "send") {
      if (session.role !== "manager") throw new Error("Only a manager can send a notification");
      const id = crypto.randomUUID();
      const [row] = await sql`
        INSERT INTO notifications (id, body, audience, sender_id) VALUES (${id}, ${input.body}, ${input.audience}, ${session.userId})
        RETURNING *
      `;
      const notification = rowToNotification(row);
      const roster = await v2Repository.roster();
      const recipientIds = [
        ...(audienceIncludes("trainer", input.audience) ? roster.trainers.map((trainer) => trainer.id) : []),
        ...(audienceIncludes("trainee", input.audience) ? roster.trainees.map((trainee) => trainee.id) : []),
      ];
      await Promise.all(recipientIds.map((recipientId) => publishNotification(recipientId, notification)));
      return notification;
    }

    await sql`
      INSERT INTO notification_reads (user_id, last_read_at) VALUES (${session.userId}, NOW())
      ON CONFLICT (user_id) DO UPDATE SET last_read_at = NOW()
    `;
    return { userId: session.userId };
  },
};
