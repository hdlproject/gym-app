"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Ably from "ably";
import type { ManagerNotificationData, NotificationAudience, NotificationDashboard } from "@/lib/notifications/domain";
import { notificationChannelFor } from "@/lib/notifications/ably";

export function useNotificationBadge() {
  const [dashboard, setDashboard] = useState<NotificationDashboard | null>(null);
  const clientRef = useRef<Ably.Realtime | null>(null);

  const refresh = useCallback(() => {
    fetch("/api/notifications/dashboard").then((r) => (r.ok ? r.json() : null)).then((next: NotificationDashboard | null) => { if (next) setDashboard(next); }).catch(() => undefined);
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const portalUserId = dashboard && dashboard.role !== "manager" ? dashboard.userId : null;

  useEffect(() => {
    if (!portalUserId) return;
    let cancelled = false;
    fetch("/api/notifications/ably-token").then((r) => (r.ok ? r.json() : null)).then((tokenRequest) => {
      if (cancelled || !tokenRequest) return;
      const client = new Ably.Realtime({ authCallback: (_data, callback) => callback(null, tokenRequest) });
      clientRef.current = client;
      client.channels.get(notificationChannelFor(portalUserId)).subscribe("notification", () => refresh());
    }).catch(() => undefined);
    return () => { cancelled = true; clientRef.current?.close(); clientRef.current = null; };
  }, [portalUserId, refresh]);

  return { dashboard, refresh };
}

export function NotificationBadge({ dashboard, refresh }: { dashboard: NotificationDashboard | null; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  if (!dashboard || dashboard.role === "manager") {
    return <button className="icon-button" aria-label="Notifications" disabled>♢</button>;
  }
  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && dashboard.unreadCount > 0) {
      fetch("/api/notifications/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "markRead" }) }).then(refresh).catch(() => undefined);
    }
  };
  return (
    <div className="notification-badge">
      <button className="icon-button" onClick={toggle} aria-label="Notifications">♢{dashboard.unreadCount > 0 && <i />}</button>
      {open && (
        <div className="notification-dropdown">
          <div className="notification-dropdown-head"><strong>Notifications</strong><button onClick={() => setOpen(false)} aria-label="Close notifications">×</button></div>
          {dashboard.items.map((item) => (
            <div key={item.id} className={`notification-item ${item.unread ? "unread" : ""}`}>
              <p>{item.body}</p>
              <time>{relative(item.createdAt)}</time>
            </div>
          ))}
          {!dashboard.items.length && <p className="chat-empty">No notifications yet.</p>}
        </div>
      )}
    </div>
  );
}

export function NotificationComposePage({ data, busy, onSend }: { data: ManagerNotificationData | null; busy: boolean; onSend: (body: string, audience: NotificationAudience) => void }) {
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<NotificationAudience>("all");
  if (!data) return <div className="portal-loading">Loading notifications…</div>;
  const send = () => { if (!body.trim()) return; onSend(body, audience); setBody(""); };
  return (
    <div className="notification-compose-page">
      <div className="notification-compose">
        <textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Write a notification…" maxLength={2000} />
        <div className="audience-picker">
          {(["all", "trainers", "trainees"] as const).map((option) => (
            <button key={option} type="button" className={audience === option ? "active" : ""} onClick={() => setAudience(option)}>{audienceLabel(option)}</button>
          ))}
        </div>
        <button className="primary-button" disabled={busy || !body.trim()} onClick={send}>Send</button>
      </div>
      <div className="notification-history">
        <strong>Sent history</strong>
        {data.sent.map((item) => (
          <div key={item.id} className="notification-history-row">
            <p>{item.body}</p>
            <span className="audience-tag">{audienceLabel(item.audience)}</span>
            <time>{relative(item.createdAt)}</time>
          </div>
        ))}
        {!data.sent.length && <p className="chat-empty">No notifications sent yet.</p>}
      </div>
    </div>
  );
}

function audienceLabel(value: NotificationAudience) { return value === "all" ? "Everyone" : value[0].toUpperCase() + value.slice(1); }
function relative(value: string) {
  const days = Math.round((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
