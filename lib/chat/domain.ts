export type ChatRole = "manager" | "trainer" | "trainee" | "bot";

export type ChatPartner = {
  id: string;
  role: ChatRole;
  name: string;
};

export type ChatRoom = {
  id: string;
  role: ChatRole;
  name: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unread: boolean;
};

export type ChatMessage = {
  id: string;
  senderId: string;
  senderRole: ChatRole;
  recipientId: string;
  recipientRole: ChatRole;
  body: string;
  createdAt: string;
};

export type ChatDashboard = { role: ChatRole; userId: string; partners: ChatRoom[] };
