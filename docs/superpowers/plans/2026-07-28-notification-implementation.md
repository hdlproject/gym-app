# Notification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Notification half of `prd/v5_communication_channel.md` — manager broadcasts a message to an audience (all / trainers / trainees), every targeted trainer/trainee sees a green→grey badge, manager sees a compose form plus sent history.

**Architecture:** Two new Postgres tables (`notifications`, `notification_reads`) following the exact durable-table style of `016_chat.sql`; a pure `audienceIncludes` matcher; a repository + Zod action-dispatch route pair mirroring `lib/chat/*` and `app/api/chat/*`; a standalone Ably client/token route (not sharing chat's connection — see spec's "Delivery" section for why); a `components/notifications.tsx` UI file wired additively into `gym-app.tsx` and `staff-portal.tsx`.

**Tech Stack:** Next.js API routes, raw `postgres` tagged-SQL (no ORM), Zod validation, Ably JS SDK (already an installed dependency from Chat Platform), plain `node:test`.

## Global Constraints

- Follow `database/001_initial.sql` / `016_chat.sql` SQL style: `TEXT`/`UUID` primary keys, `CHECK` constraints, `TIMESTAMPTZ DEFAULT NOW()`.
- New code uses the session's `userId`/`role` (`lib/auth/session.ts`'s `AppSession`), never hardcoded demo ids.
- Audience values are exactly `'all' | 'trainers' | 'trainees'` — manager is never a recipient of any value.
- Sent-history list caps at 50 rows; each trainer/trainee's badge dropdown caps at 20 rows. No pagination beyond that.
- Notification's Ably client is a separate connection/token route from chat's — do not extend `lib/chat/ably.ts` or `/api/chat/ably-token`.
- `npm test` (`node --test --experimental-strip-types tests/**/*.test.ts`), `npm run typecheck` (`tsc --noEmit`), `npm run lint` (`eslint .`) must all stay green.

---

### Task 1: Data model, domain types, validation, audience matcher

**Files:**
- Create: `database/017_notifications.sql`
- Create: `lib/notifications/domain.ts`
- Create: `lib/notifications/validation.ts`
- Create: `lib/notifications/audience.ts`
- Test: `tests/notifications.test.ts`

**Interfaces:**
- Produces: `Notification`, `ManagerNotificationData`, `PortalNotificationData`, `NotificationDashboard` types (`lib/notifications/domain.ts`); `notificationActionSchema`, `NotificationAction` (`lib/notifications/validation.ts`); `audienceIncludes(role, audience): boolean` (`lib/notifications/audience.ts`).

- [ ] **Step 1: Write the migration**

```sql
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  audience TEXT NOT NULL CHECK (audience IN ('all','trainers','trainees')),
  sender_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_created_idx ON notifications(created_at DESC);

CREATE TABLE IF NOT EXISTS notification_reads (
  user_id TEXT PRIMARY KEY,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

Save as `database/017_notifications.sql`.

- [ ] **Step 2: Write domain types**

```ts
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
```

Save as `lib/notifications/domain.ts`.

- [ ] **Step 3: Write the audience matcher**

```ts
export function audienceIncludes(role: "trainer" | "trainee", audience: "all" | "trainers" | "trainees"): boolean {
  if (audience === "all") return true;
  return audience === (role === "trainer" ? "trainers" : "trainees");
}
```

Save as `lib/notifications/audience.ts`.

- [ ] **Step 4: Write validation**

```ts
import { z } from "zod";

const send = z.object({ action: z.literal("send"), body: z.string().min(1).max(2000), audience: z.enum(["all", "trainers", "trainees"]) });
const markRead = z.object({ action: z.literal("markRead") });

export const notificationActionSchema = z.discriminatedUnion("action", [send, markRead]);
export type NotificationAction = z.infer<typeof notificationActionSchema>;
```

Save as `lib/notifications/validation.ts`.

- [ ] **Step 5: Write the failing test**

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { audienceIncludes } from "../lib/notifications/audience.ts";
import { notificationActionSchema } from "../lib/notifications/validation.ts";

test("audienceIncludes: 'all' matches every role", () => {
  assert.equal(audienceIncludes("trainer", "all"), true);
  assert.equal(audienceIncludes("trainee", "all"), true);
});

test("audienceIncludes: 'trainers' matches only trainer", () => {
  assert.equal(audienceIncludes("trainer", "trainers"), true);
  assert.equal(audienceIncludes("trainee", "trainers"), false);
});

test("audienceIncludes: 'trainees' matches only trainee", () => {
  assert.equal(audienceIncludes("trainee", "trainees"), true);
  assert.equal(audienceIncludes("trainer", "trainees"), false);
});

test("send requires a non-empty body within 2000 chars and a valid audience", () => {
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "hi", audience: "all" }).success, true);
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "", audience: "all" }).success, false);
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "x".repeat(2001), audience: "all" }).success, false);
  assert.equal(notificationActionSchema.safeParse({ action: "send", body: "hi", audience: "everyone" }).success, false);
});

test("markRead needs no fields beyond the action", () => {
  assert.equal(notificationActionSchema.safeParse({ action: "markRead" }).success, true);
});

test("unknown action is rejected", () => {
  assert.equal(notificationActionSchema.safeParse({ action: "delete", body: "hi", audience: "all" }).success, false);
});
```

Save as `tests/notifications.test.ts`.

- [ ] **Step 6: Run test to verify it fails**

Run: `npm test`
Expected: FAIL — `Cannot find module '../lib/notifications/audience.ts'` (files don't exist yet if steps above weren't saved) or pass immediately if Steps 1-4 were already written first. Since this plan writes the implementation before the test in Steps 1-4, run the test now to confirm it actually passes cleanly with no typos.

- [ ] **Step 7: Run test to verify it passes**

Run: `npm test`
Expected: PASS — all 6 new tests green, existing suite unaffected.

- [ ] **Step 8: Commit**

```bash
git add database/017_notifications.sql lib/notifications/domain.ts lib/notifications/validation.ts lib/notifications/audience.ts tests/notifications.test.ts
git commit -m "feat: add notification data model, domain types, and audience matcher"
```

---

### Task 2: Ably helpers (standalone from chat)

**Files:**
- Create: `lib/notifications/ably.ts`

**Interfaces:**
- Consumes: `Notification` type (Task 1, `lib/notifications/domain.ts`).
- Produces: `notificationChannelFor(userId: string): string`, `publishNotification(userId: string, notification: Notification): Promise<void>`, `mintTokenRequest(userId: string): Promise<Ably.TokenRequest>`.

- [ ] **Step 1: Write the module**

```ts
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
```

Save as `lib/notifications/ably.ts`. This intentionally mirrors `lib/chat/ably.ts` line-for-line in style but stays a separate module/connection (see spec's Delivery section).

- [ ] **Step 2: Add a test for the pure channel-naming function**

Add to `tests/notifications.test.ts`:

```ts
import { notificationChannelFor } from "../lib/notifications/ably.ts";

test("notificationChannelFor scopes a channel to exactly one user", () => {
  assert.equal(notificationChannelFor("trainee_2"), "notifications:trainee_2");
});
```

- [ ] **Step 3: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add lib/notifications/ably.ts tests/notifications.test.ts
git commit -m "feat: add standalone Ably helpers for notification delivery"
```

---

### Task 3: Repository

**Files:**
- Create: `lib/notifications/repository.ts`

**Interfaces:**
- Consumes: `database()` (`lib/data/database.ts`), `AppSession` (`lib/auth/session.ts`), `v2Repository.roster()` → `{ trainers: {id,name}[], trainees: {id,name,trainerId}[] }` (`lib/v2/repository.ts`), `audienceIncludes` (Task 1), `publishNotification` (Task 2), `NotificationAction` (Task 1), domain types (Task 1).
- Produces: `notificationRepository.dashboard(session): Promise<NotificationDashboard>`, `notificationRepository.act(input, session): Promise<Notification | {userId:string}>`.

- [ ] **Step 1: Write the repository**

```ts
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
```

Save as `lib/notifications/repository.ts`. No unit test for this file — it's a thin DB-touching layer with no DB available in this test environment, exactly like `lib/chat/repository.ts` and `lib/store/repository.ts` (both untested directly; covered by the manual verification pass in Task 6).

- [ ] **Step 2: Run typecheck to confirm the repository compiles against Task 1/2's types**

Run: `npm run typecheck`
Expected: PASS, no new errors.

- [ ] **Step 3: Commit**

```bash
git add lib/notifications/repository.ts
git commit -m "feat: add notification repository (dashboard + send/markRead)"
```

---

### Task 4: API routes

**Files:**
- Create: `app/api/notifications/dashboard/route.ts`
- Create: `app/api/notifications/actions/route.ts`
- Create: `app/api/notifications/ably-token/route.ts`

**Interfaces:**
- Consumes: `requireRequestRole` (`lib/auth/api.ts`), `notificationRepository` (Task 3), `notificationActionSchema` (Task 1), `mintTokenRequest` (Task 2).

- [ ] **Step 1: Write the dashboard route**

```ts
import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { notificationRepository } from "@/lib/notifications/repository";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  return NextResponse.json(await notificationRepository.dashboard(sessionResult.session));
}
```

Save as `app/api/notifications/dashboard/route.ts`.

- [ ] **Step 2: Write the actions route**

```ts
import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { notificationRepository } from "@/lib/notifications/repository";
import { notificationActionSchema } from "@/lib/notifications/validation";

export async function POST(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const parsed = notificationActionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid action", issues: parsed.error.flatten() }, { status: 400 });
  try {
    return NextResponse.json(await notificationRepository.act(parsed.data, sessionResult.session));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Action failed" }, { status: 409 });
  }
}
```

Save as `app/api/notifications/actions/route.ts`.

- [ ] **Step 3: Write the Ably token route**

```ts
import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { mintTokenRequest } from "@/lib/notifications/ably";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  try {
    return NextResponse.json(await mintTokenRequest(sessionResult.session.userId));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not mint notification token" }, { status: 503 });
  }
}
```

Save as `app/api/notifications/ably-token/route.ts`.

- [ ] **Step 4: Run typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/api/notifications
git commit -m "feat: add notification API routes (dashboard, actions, ably-token)"
```

---

### Task 5: UI components

**Files:**
- Create: `components/notifications.tsx`
- Modify: `app/globals.css` (append new rules after the existing `.chat-*` block, around line 224)

**Interfaces:**
- Consumes: `NotificationDashboard`, `ManagerNotificationData`, `NotificationAudience` (Task 1, `lib/notifications/domain.ts`), `notificationChannelFor` (Task 2, `lib/notifications/ably.ts`).
- Produces: `useNotificationBadge()` hook returning `{ dashboard: NotificationDashboard | null; refresh: () => void }`; `NotificationBadge({ dashboard, refresh })` component; `NotificationComposePage({ data, busy, onSend })` component.

- [ ] **Step 1: Write the component file**

```tsx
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
      const client = new Ably.Realtime({ authCallback: (_, callback) => callback(null, tokenRequest) });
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
```

Save as `components/notifications.tsx`.

- [ ] **Step 2: Append CSS**

In `app/globals.css`, immediately after the existing chat CSS block (the line `.chat-empty{padding:20px...}`, around line 224), append:

```css
.notification-badge{position:relative}
.icon-button i{background:#52a66e}
.notification-dropdown{position:absolute;right:0;top:48px;width:300px;max-height:360px;overflow-y:auto;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);z-index:30}
.notification-dropdown-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line)}
.notification-dropdown-head strong{flex:1}
.notification-dropdown-head button{border:0;background:none;color:var(--ink);font-size:16px}
.notification-item{padding:12px 14px;border-bottom:1px solid var(--line)}
.notification-item p{margin:0;font-size:13px}
.notification-item time{color:var(--muted);font-size:11px}
.notification-item.unread p{color:var(--coral);font-weight:700}
.notification-compose-page{max-width:640px;display:grid;gap:24px}
.notification-compose{border:1px solid var(--line);border-radius:13px;background:var(--card);padding:20px;display:grid;gap:14px}
.notification-compose textarea{width:100%;min-height:90px;border:1px solid #dcded8;border-radius:8px;padding:12px;font:inherit;resize:vertical}
.audience-picker{display:flex;gap:8px}
.audience-picker button{border:1px solid var(--line);background:white;border-radius:9px;padding:9px 14px;font-size:12px;font-weight:700}
.audience-picker button.active{border-color:var(--coral);background:#fff9f7;box-shadow:0 0 0 1px var(--coral)}
.notification-history{border:1px solid var(--line);border-radius:13px;background:var(--card);padding:20px;display:grid;gap:10px}
.notification-history-row{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.notification-history-row p{margin:0;font-size:13px}
.audience-tag{background:#deede3;color:#35714e;padding:3px 7px;border-radius:10px;font-size:9px;text-transform:uppercase}
```

The `.icon-button i{background:#52a66e}` override changes chat/notification unread dots from the default coral to green — matches the PRD's explicit "badge turn green" wording (chat's own unread dot on the pill stays coral via `.chat-pill-badge`, which is a distinct class untouched by this rule).

- [ ] **Step 3: Run typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add components/notifications.tsx app/globals.css
git commit -m "feat: add notification badge, dropdown, and manager compose UI"
```

---

### Task 6: Wire into gym-app.tsx and staff-portal.tsx + manual verification

**Files:**
- Modify: `components/gym-app.tsx`
- Modify: `components/staff-portal.tsx`

**Interfaces:**
- Consumes: `useNotificationBadge`, `NotificationBadge`, `NotificationComposePage` (Task 5, `components/notifications.tsx`); `ManagerNotificationData` (Task 1).

- [ ] **Step 1: Wire `gym-app.tsx` (trainee)**

Add the import near the existing chat import:

```ts
import { useNotificationBadge, NotificationBadge } from "@/components/notifications";
```

Add the hook call near the existing `useChatRoster()` call:

```ts
const { dashboard: notificationDashboard, refresh: refreshNotifications } = useNotificationBadge();
```

Replace the placeholder notification button (currently `<button className="icon-button" onClick={() => notify("You're all caught up", "No new notifications right now.")} aria-label="Notifications">♢<i /></button>` inside the `topbar`'s `top-actions` div) with:

```tsx
<NotificationBadge dashboard={notificationDashboard} refresh={refreshNotifications} />
```

- [ ] **Step 2: Wire `staff-portal.tsx` (manager + trainer)**

Add the import near the existing chat import:

```ts
import { useNotificationBadge, NotificationBadge, NotificationComposePage } from "@/components/notifications";
import type { ManagerNotificationData } from "@/lib/notifications/domain";
```

Add the hook call near the existing `useChatRoster()` call:

```ts
const { dashboard: notificationDashboard, refresh: refreshNotifications } = useNotificationBadge();
```

In the `staff-topbar`'s `top-actions` div (currently `<div className="top-actions"><span className="session-pill">{role}</span><button className="outline-button" ...>Logout</button></div>`), insert the badge between the session pill and the logout button:

```tsx
<div className="top-actions">
  <span className="session-pill">{role}</span>
  <NotificationBadge dashboard={notificationDashboard} refresh={refreshNotifications} />
  <button className="outline-button" disabled={loggingOut} onClick={()=>void logout()}>{loggingOut?"Logging out…":"Logout"}</button>
</div>
```

Add `"notifications"` to `managerNav` (manager only, per the PRD — trainers/trainees only get the badge):

```ts
const managerNav = [["home","⌂","Overview"],["registrations","◎","Registrations"],["allocations","⇄","Trainer allocation"],["inventory","▣","Inventory"],["chat","💬","Chat"],["notifications","🔔","Notifications"]] as const;
```

Pass `notificationDashboard` and a send handler down to `ManagerViews`. Where `ManagerViews` is currently invoked:

```tsx
role === "manager" && data.role === "manager" ? <ManagerViews data={data} view={view} onViewChange={setView} allocationFilter={allocationFilter} setAllocationFilter={setAllocationFilter} busy={busy} choices={trainerChoices} setChoices={setTrainerChoices} act={act} storeData={storeData as ManagerStoreData|null} notificationData={notificationDashboard as ManagerNotificationData|null}/>
```

Update `ManagerViews`' prop type and add the `notifications` view branch:

```tsx
function ManagerViews({data,view,onViewChange,allocationFilter,setAllocationFilter,busy,choices,setChoices,act,storeData,notificationData}:{data:ManagerData;view:string;onViewChange:(view:string)=>void;allocationFilter:AllocationFilter;setAllocationFilter:(filter:AllocationFilter)=>void;busy:string|null;choices:Record<string,string>;setChoices:(value:Record<string,string>)=>void;act:(body:Record<string,unknown>,success:string,endpoint?:string)=>void;storeData:ManagerStoreData|null;notificationData:ManagerNotificationData|null}) {
```

Add the branch (immediately before the existing final `return <PortalPage eyebrow="MANAGER" title="Inventory & purchase requests"...` line, which currently serves as the catch-all "inventory" view):

```tsx
if(view==="notifications") return <PortalPage eyebrow="MANAGER" title="Notifications" description="Broadcast a message to trainers, trainees, or everyone."><NotificationComposePage data={notificationData} busy={busy==="send"} onSend={(body,audience)=>act({action:"send",body,audience},"Notification sent","/api/notifications/actions")}/></PortalPage>;
```

- [ ] **Step 3: Run typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: PASS, all prior suites plus `notifications.test.ts` green.

- [ ] **Step 5: Apply the migration**

Run: `npm run db:migrate` (or `npm run infra:migrate` if using the Docker Compose Postgres)
Expected: `017_notifications.sql` applied, no errors.

- [ ] **Step 6: Manual verification with `npm run dev`**

Using the seeded demo logins (manager `manager.test`/`ManagerTest!2026`, trainer `trainer.test`/`TrainerTest!2026`, trainee `trainee.test`/`TraineeTest!2026`):

1. Log in as manager → open "Notifications" → send a `trainers`-only message.
2. In a second browser/session, log in as the trainer → confirm the badge shows a green dot; if `ABLY_API_KEY` is set, confirm it appears live without a manual refresh (poll fallback covers it either way within 15s).
3. In a third session, log in as the trainee → confirm the trainee's badge stays empty (audience was `trainers`-only).
4. Back in the trainer session, click the badge → confirm the message appears, and the dot disappears (grey) after opening; reload the page and confirm it stays grey.
5. Reload the manager session → confirm "Notifications" page still shows the sent message in history with the "Trainers" audience tag.
6. Confirm the manager's own badge stays empty throughout.
7. As a restriction check: send an `all` notification, confirm both a trainer and a trainee session pick it up.

- [ ] **Step 7: Commit**

```bash
git add components/gym-app.tsx components/staff-portal.tsx
git commit -m "feat: wire notification badge and manager compose page into portals"
```

---

## Self-Review

**Spec coverage:** Data model ✓ (Task 1), audience matching ✓ (Task 1), API routes ✓ (Task 4), delivery ✓ (Task 2, standalone Ably), UI badge + dropdown + compose + sent history ✓ (Task 5/6), testing ✓ (Task 1/2), manager sender-only with no special-case code ✓ (badge component's manager branch just renders nothing to open, no audience logic touches "manager").

**Placeholder scan:** No TBD/TODO; every step has full code.

**Type consistency:** `NotificationDashboard = ManagerNotificationData | PortalNotificationData` (Task 1) is the exact type threaded through `notificationRepository.dashboard()` (Task 3), `useNotificationBadge()` (Task 5), and both wiring call sites (Task 6). `NotificationAudience` used consistently in `validation.ts`, `domain.ts`, `audience.ts`, and `NotificationComposePage`'s `onSend` signature. `audienceIncludes(role, audience)` signature matches its one call site in `repository.ts`'s recipient-resolution loop.
