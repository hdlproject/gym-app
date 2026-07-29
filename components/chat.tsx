"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Ably from "ably";
import type { ChatDashboard, ChatMessage, ChatRoom } from "@/lib/chat/domain";
import { channelNameFor } from "@/lib/chat/ably";

export function useChatRoster() {
  const [dashboard, setDashboard] = useState<ChatDashboard | null>(null);
  const clientRef = useRef<Ably.Realtime | null>(null);

  const refresh = useCallback(() => {
    fetch("/api/chat/dashboard").then((r) => (r.ok ? r.json() : null)).then((next: ChatDashboard | null) => { if (next) setDashboard(next); }).catch(() => undefined);
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!dashboard) return;
    let cancelled = false;
    fetch("/api/chat/ably-token").then((r) => (r.ok ? r.json() : null)).then((tokenRequest) => {
      if (cancelled || !tokenRequest) return;
      const client = new Ably.Realtime({ authCallback: (_, callback) => callback(null, tokenRequest) });
      clientRef.current = client;
      dashboard.partners.forEach((partner) => {
        client.channels.get(channelNameFor(dashboard.userId, partner.id)).subscribe("message", () => refresh());
      });
    }).catch(() => undefined);
    return () => { cancelled = true; clientRef.current?.close(); clientRef.current = null; };
  }, [dashboard?.userId, refresh]);

  return { dashboard, refresh };
}

export function ChatFloatingBox({ dashboard, refresh }: { dashboard: ChatDashboard | null; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [activePartnerId, setActivePartnerId] = useState<string | null>(null);
  if (!dashboard) return null;
  const unreadCount = dashboard.partners.filter((partner) => partner.unread).length;
  const activePartner = dashboard.partners.find((partner) => partner.id === activePartnerId) ?? null;
  return (
    <div className="chat-floating">
      {!open && (
        <button className="chat-pill" onClick={() => setOpen(true)} aria-label="Open chat">
          <span className="chat-pill-icon">💬</span><span className="chat-pill-label">Chat</span>{unreadCount > 0 && <span className="chat-pill-badge">{unreadCount}</span>}
        </button>
      )}
      {open && (
        <div className="chat-box">
          <ChatRoomList partners={dashboard.partners} activeId={activePartnerId} onSelect={setActivePartnerId} onClose={() => setOpen(false)} />
          {activePartner ? <ChatThread partner={activePartner} onSent={refresh} /> : <ChatEmptyPane />}
        </div>
      )}
    </div>
  );
}

export function ChatListPage({ dashboard, refresh }: { dashboard: ChatDashboard | null; refresh: () => void }) {
  const [activePartnerId, setActivePartnerId] = useState<string | null>(null);
  if (!dashboard) return <div className="chat-list-page portal-loading">Loading chats…</div>;
  const activePartner = dashboard.partners.find((partner) => partner.id === activePartnerId) ?? null;
  return (
    <div className="chat-list-page">
      <ChatRoomList partners={dashboard.partners} activeId={activePartnerId} onSelect={setActivePartnerId} heading={`Chat (${dashboard.partners.length})`} />
      {activePartner ? <ChatThread partner={activePartner} onSent={refresh} /> : <ChatEmptyPane />}
    </div>
  );
}

function ChatEmptyPane() {
  return (
    <div className="chat-empty-pane">
      <span className="chat-empty-icon">💬</span>
      <h3>Start a conversation</h3>
      <p>Pick a name from the list to start chatting.</p>
    </div>
  );
}

function ChatRoomList({ partners, activeId, onSelect, onClose, heading }: { partners: ChatRoom[]; activeId?: string | null; onSelect: (id: string) => void; onClose?: () => void; heading?: string }) {
  return (
    <div className="chat-room-list">
      <div className="chat-box-head"><strong>{heading ?? "Chats"}</strong>{onClose && <button onClick={onClose} aria-label="Close chat">×</button>}</div>
      <div className="chat-room-rows">
        {partners.map((partner) => (
          <button key={partner.id} className={`chat-room-row ${partner.unread ? "unread" : ""} ${partner.id === activeId ? "active" : ""}`} onClick={() => onSelect(partner.id)}>
            <span className={`chat-room-avatar role-${partner.role}`}>{initials(partner.name)}</span>
            <div>
              <strong>{partner.name}</strong>
              <span className={`chat-room-role role-${partner.role}`}>{partner.role}</span>
              <small>{partner.lastMessage ?? "No messages yet"}</small>
            </div>
            <div className="chat-room-meta">
              <time>{partner.lastMessageAt ? relative(partner.lastMessageAt) : ""}</time>
              {partner.unread && <i className="chat-room-dot" />}
            </div>
          </button>
        ))}
        {!partners.length && <p className="chat-empty">No chat partners yet.</p>}
      </div>
    </div>
  );
}

function ChatThread({ partner, onSent }: { partner: ChatRoom; onSent: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const loadThread = useCallback(() => {
    fetch(`/api/chat/thread?partnerId=${encodeURIComponent(partner.id)}`).then((r) => (r.ok ? r.json() : [])).then(setMessages).catch(() => undefined);
  }, [partner.id]);

  useEffect(() => {
    loadThread();
    fetch("/api/chat/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "markRead", partnerId: partner.id }) }).then(onSent).catch(() => undefined);
  }, [partner.id, loadThread, onSent]);

  const send = async () => {
    if (!body.trim()) return;
    setBusy(true);
    const response = await fetch("/api/chat/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "sendMessage", partnerId: partner.id, body }) });
    setBusy(false);
    if (response.ok) { setBody(""); loadThread(); onSent(); }
  };

  return (
    <div className="chat-thread">
      <div className="chat-box-head"><span className={`chat-room-avatar role-${partner.role}`}>{initials(partner.name)}</span><strong>{partner.name}</strong></div>
      <div className="chat-messages">
        {messages.map((message) => <div key={message.id} className={`chat-message ${message.senderId === partner.id ? "from-partner" : "from-me"}`}>{message.body}</div>)}
        {!messages.length && <p className="chat-empty">No messages yet. Say hello.</p>}
      </div>
      <div className="chat-compose">
        <input value={body} onChange={(event) => setBody(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void send(); }} placeholder="Type a message…" maxLength={2000} />
        <button disabled={busy || !body.trim()} onClick={() => void send()}>Send</button>
      </div>
    </div>
  );
}

function initials(name: string) { return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(); }
function relative(value: string) {
  const days = Math.round((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
