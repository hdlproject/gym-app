export type NotificationAudience = "all" | "trainers" | "trainees";

export type Notification = {
  id: string;
  body: string;
  audience: NotificationAudience;
  senderId: string;
  createdAt: string;
};

export type ManagerNotificationData = { role: "manager"; sent: Notification[] };
export type PortalNotificationData = { role: "trainer" | "trainee"; userId: string; items: (Notification & { unread: boolean })[]; unreadCount: number };
export type NotificationDashboard = ManagerNotificationData | PortalNotificationData;
