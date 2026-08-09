# Chat Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship bidirectional unicast chat between manager, trainers, and trainees (per `docs/superpowers/specs/2026-07-28-chat-platform-design.md`), with Postgres as the durable store and Ably as a best-effort push transport.

**Architecture:** Real Postgres tables (`chat_messages`, `chat_reads`) accessed through a plain `chatRepository` object (mirrors `lib/store/repository.ts`). Restriction rules live in a pure, DB-free `validPartners` function. Ably publish/token logic is isolated in `lib/chat/ably.ts`; publish is best-effort (never blocks or fails message sending) since Postgres + a 15s poll are the source of truth. Zod-validated action-dispatch API routes (mirrors `app/api/store/*`). One `useChatRoster` hook drives both the floating box and the full list page.

**Tech Stack:** Next.js API routes, `postgres` (existing `postgres` package), Zod, `ably` npm package (new dependency), plain `node:test`.

## Global Constraints

- No new abstractions beyond what the spec calls for — no `chat_rooms` table, no factory/DI wrapper around the repository (mirrors `storeRepository`'s plain-object style, not `v3b`'s provider-injection style, since chat's persistence is CRUD+restriction like store, not a swappable cloud call).
- Ably publish is best-effort: a failed/unconfigured Ably call must never throw or block `sendMessage` — Postgres insert is what matters.
- Message body: 1–2000 chars (`CHECK` constraint + Zod, both layers, matching `products`/store's dual-validation style).
- Restriction enforcement happens server-side in `chatRepository.act`/`thread` (checking `validPartners`), not just in the UI.
- Migration file: `database/016_chat.sql` (last existing migration is `015_seed_trainers.sql`).
- Follow existing repository pattern exactly: `requiredDatabase()` throws `Error("DATABASE_URL is required because ...")` when unconfigured (see `lib/store/repository.ts:6-10`).

---

### Task 1: Chat domain types, roster restriction logic, and validation schema

**Files:**
- Create: `lib/chat/domain.ts`
- Create: `lib/chat/roster.ts`
- Create: `lib/chat/validation.ts`
- Test: `tests/chat-roster.test.ts`

**Interfaces:**
- Consumes: nothing (pure, no DB/network).
- Produces: `ChatRole`, `ChatPartner`, `ChatRoom`, `ChatMessage`, `ChatDashboard` types (Task 4/5 build on these); `validPartners(session, roster, manager): ChatPartner[]` (Task 4 calls this); `chatActionSchema`/`ChatAction` (Task 4/5 use these).

- [ ] **Step 1: Write the failing tests**

```ts
// tests/chat-roster.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { validPartners } from "../lib/chat/roster.ts";
import { chatActionSchema } from "../lib/chat/validation.ts";

const manager = { id: "manager_demo", name: "Manager" };
const roster = {
  trainers: [
    { id: "trainer_maya", name: "Maya Kusuma" },
    { id: "trainer_bima", name: "Bima Pratama" },
  ],
  trainees: [
    { id: "member_demo", name: "Alex Rivera", trainerId: "trainer_maya" },
    { id: "member_new", name: "New Trainee", trainerId: null },
  ],
};

test("manager can chat every trainer and every trainee", () => {
  const partners = validPartners({ userId: "manager_demo", role: "manager" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id).toSorted(), ["member_demo", "member_new", "trainer_bima", "trainer_maya"]);
});

test("trainer can chat all trainers (not self), only their own trainees, and the manager", () => {
  const partners = validPartners({ userId: "trainer_maya", role: "trainer" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id).toSorted(), ["manager_demo", "member_demo", "trainer_bima"]);
});

test("trainee can chat their assigned trainer and the manager", () => {
  const partners = validPartners({ userId: "member_demo", role: "trainee" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id).toSorted(), ["manager_demo", "trainer_maya"]);
});

test("trainee with no assigned trainer yet can only chat the manager", () => {
  const partners = validPartners({ userId: "member_new", role: "trainee" }, roster, manager);
  assert.deepEqual(partners.map((p) => p.id), ["manager_demo"]);
});

test("sendMessage requires a non-empty body within 2000 chars", () => {
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", partnerId: "trainer_maya", body: "hi" }).success, true);
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", partnerId: "trainer_maya", body: "" }).success, false);
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", partnerId: "trainer_maya", body: "x".repeat(2001) }).success, false);
});

test("sendMessage and markRead both require a partnerId", () => {
  assert.equal(chatActionSchema.safeParse({ action: "sendMessage", body: "hi" }).success, false);
  assert.equal(chatActionSchema.safeParse({ action: "markRead", partnerId: "trainer_maya" }).success, true);
  assert.equal(chatActionSchema.safeParse({ action: "markRead" }).success, false);
});

test("unknown action is rejected", () => {
  assert.equal(chatActionSchema.safeParse({ action: "deleteMessage", partnerId: "trainer_maya" }).success, false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL — `Cannot find module '../lib/chat/roster.ts'` (files don't exist yet).

- [ ] **Step 3: Write the domain types**

```ts
// lib/chat/domain.ts
export type ChatRole = "manager" | "trainer" | "trainee";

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
```

- [ ] **Step 4: Write the roster restriction logic**

```ts
// lib/chat/roster.ts
import type { ChatPartner, ChatRole } from "./domain";

export type ChatRosterInput = {
  trainers: { id: string; name: string }[];
  trainees: { id: string; name: string; trainerId: string | null }[];
};

export function validPartners(session: { userId: string; role: ChatRole }, roster: ChatRosterInput, manager: { id: string; name: string }): ChatPartner[] {
  if (session.role === "manager") {
    return [
      ...roster.trainers.map((trainer) => ({ id: trainer.id, role: "trainer" as const, name: trainer.name })),
      ...roster.trainees.map((trainee) => ({ id: trainee.id, role: "trainee" as const, name: trainee.name })),
    ];
  }
  if (session.role === "trainer") {
    return [
      ...roster.trainers.filter((trainer) => trainer.id !== session.userId).map((trainer) => ({ id: trainer.id, role: "trainer" as const, name: trainer.name })),
      ...roster.trainees.filter((trainee) => trainee.trainerId === session.userId).map((trainee) => ({ id: trainee.id, role: "trainee" as const, name: trainee.name })),
      { id: manager.id, role: "manager" as const, name: manager.name },
    ];
  }
  const trainee = roster.trainees.find((item) => item.id === session.userId);
  const partners: ChatPartner[] = [];
  if (trainee?.trainerId) {
    const trainer = roster.trainers.find((item) => item.id === trainee.trainerId);
    if (trainer) partners.push({ id: trainer.id, role: "trainer" as const, name: trainer.name });
  }
  partners.push({ id: manager.id, role: "manager" as const, name: manager.name });
  return partners;
}
```

- [ ] **Step 5: Write the validation schema**

```ts
// lib/chat/validation.ts
import { z } from "zod";

const sendMessage = z.object({ action: z.literal("sendMessage"), partnerId: z.string().min(1), body: z.string().min(1).max(2000) });
const markRead = z.object({ action: z.literal("markRead"), partnerId: z.string().min(1) });

export const chatActionSchema = z.discriminatedUnion("action", [sendMessage, markRead]);
export type ChatAction = z.infer<typeof chatActionSchema>;
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npm test`
Expected: PASS — all 7 tests in `tests/chat-roster.test.ts` green.

- [ ] **Step 7: Commit**

```bash
git add lib/chat/domain.ts lib/chat/roster.ts lib/chat/validation.ts tests/chat-roster.test.ts
git commit -m "Add chat domain types, restriction logic, and action schema"
```

---

### Task 2: Database migration + v2Repository roster export

**Files:**
- Create: `database/016_chat.sql`
- Modify: `lib/v2/repository.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: `chat_messages`/`chat_reads` tables (Task 4 queries these); `v2Repository.roster(): Promise<{trainers: TrainerOption[], trainees: PortalTrainee[]}>` (Task 4 calls this).

- [ ] **Step 1: Write the migration**

```sql
-- database/016_chat.sql
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY,
  sender_id TEXT NOT NULL,
  sender_role user_role NOT NULL,
  recipient_id TEXT NOT NULL,
  recipient_role user_role NOT NULL,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS chat_messages_sender_idx ON chat_messages(sender_id, recipient_id, created_at);
CREATE INDEX IF NOT EXISTS chat_messages_recipient_idx ON chat_messages(recipient_id, sender_id, created_at);

CREATE TABLE IF NOT EXISTS chat_reads (
  user_id TEXT NOT NULL,
  partner_id TEXT NOT NULL,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, partner_id)
);
```

- [ ] **Step 2: Apply the migration and verify**

Run: `npm run db:migrate`
Expected: log line applying `016_chat.sql`. Verify manually:
```bash
docker compose --env-file .env.local exec postgres psql -U form -d form -c "\d chat_messages" -c "\d chat_reads"
```
Expected: both tables listed with the columns above.

- [ ] **Step 3: Add the read-only roster export to `lib/v2/repository.ts`**

In `lib/v2/repository.ts`, add a new method to the exported `v2Repository` object, immediately after `dashboard` and before `act` (no changes to `dashboard`/`act` themselves):

```ts
  async roster() {
    const state = await getState();
    return { trainers: state.trainers, trainees: state.trainees };
  },
```

- [ ] **Step 4: Verify with typecheck**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add database/016_chat.sql lib/v2/repository.ts
git commit -m "Add chat tables and v2Repository.roster() export"
```

---

### Task 3: Ably channel naming, capability, and best-effort publish/token helpers

**Files:**
- Create: `lib/chat/ably.ts`
- Modify: `tests/chat-roster.test.ts` (append pure-function tests)
- Modify: `.env.example`
- Modify: `package.json` / `package-lock.json` (via `npm install`)

**Interfaces:**
- Consumes: `ChatMessage` from `lib/chat/domain.ts` (Task 1).
- Produces: `channelNameFor(userA, userB): string`, `capabilityFor(userId, partnerIds): Record<string,string[]>`, `publishChatMessage(channel, message): Promise<void>` (best-effort, never throws — Task 4 calls this), `mintTokenRequest(userId, partnerIds): Promise<Ably.TokenRequest>` (Task 5's `ably-token` route calls this). `channelNameFor` is also imported client-side by `components/chat.tsx` (Task 6) — must stay free of any top-level Node-only import.

- [ ] **Step 1: Install the `ably` dependency**

Run: `npm install ably`
Expected: `package.json`/`package-lock.json` updated with `ably` as a dependency.

- [ ] **Step 2: Write the failing tests (pure functions only)**

Append to `tests/chat-roster.test.ts`:

```ts
import { channelNameFor, capabilityFor } from "../lib/chat/ably.ts";

test("channelNameFor is symmetric regardless of argument order", () => {
  assert.equal(channelNameFor("trainer_maya", "member_demo"), channelNameFor("member_demo", "trainer_maya"));
  assert.equal(channelNameFor("a", "b"), "chat:a:b");
});

test("capabilityFor grants subscribe-only access scoped to the caller's own channels", () => {
  const capability = capabilityFor("member_demo", ["trainer_maya", "manager_demo"]);
  assert.deepEqual(Object.keys(capability).toSorted(), [channelNameFor("member_demo", "manager_demo"), channelNameFor("member_demo", "trainer_maya")].toSorted());
  assert.deepEqual(capability[channelNameFor("member_demo", "trainer_maya")], ["subscribe"]);
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test`
Expected: FAIL — `Cannot find module '../lib/chat/ably.ts'`.

- [ ] **Step 4: Write `lib/chat/ably.ts`**

```ts
// lib/chat/ably.ts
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
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: PASS — 9 tests total in `tests/chat-roster.test.ts`.

- [ ] **Step 6: Document the env var**

Append to `.env.example`, after the `V3B_AI_*` block:

```
# Ably (chat push delivery). Chat still works without it — the client falls back to a 15s poll.
ABLY_API_KEY=
```

- [ ] **Step 7: Verify with typecheck**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 8: Commit**

```bash
git add lib/chat/ably.ts tests/chat-roster.test.ts .env.example package.json package-lock.json
git commit -m "Add Ably channel naming, token minting, and best-effort publish helpers"
```

---

### Task 4: Chat repository (dashboard, thread, act)

**Files:**
- Create: `lib/chat/repository.ts`

**Interfaces:**
- Consumes: `validPartners` (Task 1), `v2Repository.roster()` (Task 2), `channelNameFor`/`publishChatMessage` (Task 3), `ChatAction` (Task 1), `AppSession` (existing, `lib/auth/session.ts`).
- Produces: `chatRepository.partners(session)`, `chatRepository.dashboard(session): Promise<ChatDashboard>`, `chatRepository.thread(session, partnerId): Promise<ChatMessage[]>`, `chatRepository.act(input, session): Promise<ChatMessage | {partnerId: string}>` — all consumed by Task 5's API routes.

This task has no DB-touching automated test, matching `lib/store/repository.ts`'s own precedent (only its pure `suggestions.ts`/`validation.ts` are unit-tested; the DB-touching `act`/`dashboard` are verified manually). Verification here is a manual DB check plus the full-stack manual pass at the end of Task 7.

- [ ] **Step 1: Write the repository**

```ts
// lib/chat/repository.ts
import { database } from "../data/database";
import type { AppSession } from "../auth/session";
import { v2Repository } from "../v2/repository";
import { validPartners } from "./roster";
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
      return message;
    }

    await sql`
      INSERT INTO chat_reads (user_id, partner_id, last_read_at) VALUES (${session.userId}, ${partner.id}, NOW())
      ON CONFLICT (user_id, partner_id) DO UPDATE SET last_read_at = NOW()
    `;
    return { partnerId: partner.id };
  },
};
```

- [ ] **Step 2: Verify with typecheck**

Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 3: Manual DB verification**

With `npm run infra:up` running and migrations applied, start a Node REPL or a scratch script that imports `chatRepository` and calls `dashboard`/`act` for the three seeded demo sessions (`manager_demo`, `trainer_maya`, `member_demo`) — confirm `dashboard()` returns the expected partner list per role (matches Task 1's `validPartners` test fixtures) and `act({action:"sendMessage",...})` inserts a row. Delete the scratch script afterward; this is a manual check, not a committed test (matches `store`'s repository verification style).

- [ ] **Step 4: Commit**

```bash
git add lib/chat/repository.ts
git commit -m "Add chat repository: dashboard, thread, and action handling"
```

---

### Task 5: API routes

**Files:**
- Create: `app/api/chat/dashboard/route.ts`
- Create: `app/api/chat/thread/route.ts`
- Create: `app/api/chat/actions/route.ts`
- Create: `app/api/chat/ably-token/route.ts`

**Interfaces:**
- Consumes: `chatRepository` (Task 4), `chatActionSchema` (Task 1), `mintTokenRequest` (Task 3), `requireRequestRole` (existing, `lib/auth/api.ts`).
- Produces: `GET /api/chat/dashboard`, `GET /api/chat/thread?partnerId=`, `POST /api/chat/actions`, `GET /api/chat/ably-token` — all consumed by Task 6's UI components.

- [ ] **Step 1: Write the dashboard route**

```ts
// app/api/chat/dashboard/route.ts
import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  return NextResponse.json(await chatRepository.dashboard(sessionResult.session));
}
```

- [ ] **Step 2: Write the thread route**

```ts
// app/api/chat/thread/route.ts
import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const partnerId = new URL(request.url).searchParams.get("partnerId");
  if (!partnerId) return NextResponse.json({ error: "partnerId is required" }, { status: 400 });
  try {
    return NextResponse.json(await chatRepository.thread(sessionResult.session, partnerId));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load thread" }, { status: 409 });
  }
}
```

- [ ] **Step 3: Write the actions route**

```ts
// app/api/chat/actions/route.ts
import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";
import { chatActionSchema } from "@/lib/chat/validation";

export async function POST(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const parsed = chatActionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid action", issues: parsed.error.flatten() }, { status: 400 });
  try {
    return NextResponse.json(await chatRepository.act(parsed.data, sessionResult.session));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Action failed" }, { status: 409 });
  }
}
```

- [ ] **Step 4: Write the Ably token route**

```ts
// app/api/chat/ably-token/route.ts
import { NextResponse } from "next/server";
import { requireRequestRole } from "@/lib/auth/api";
import { chatRepository } from "@/lib/chat/repository";
import { mintTokenRequest } from "@/lib/chat/ably";

export async function GET(request: Request) {
  const sessionResult = requireRequestRole(request, ["manager", "trainer", "trainee"]);
  if (sessionResult.error) return sessionResult.error;
  const partners = await chatRepository.partners(sessionResult.session);
  try {
    return NextResponse.json(await mintTokenRequest(sessionResult.session.userId, partners.map((partner) => partner.id)));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not mint chat token" }, { status: 503 });
  }
}
```

- [ ] **Step 5: Verify with typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: no errors.

- [ ] **Step 6: Manual route verification**

With `npm run dev` running and a logged-in trainee session cookie:
```bash
curl -s localhost:3000/api/chat/dashboard -H "Cookie: gym_session=<paste from browser devtools>"
```
Expected: `{"role":"trainee","userId":"member_demo","partners":[...]}`. Then confirm a foreign trainee's id is rejected:
```bash
curl -s -X POST localhost:3000/api/chat/actions -H "Cookie: ..." -H "content-type: application/json" -d '{"action":"sendMessage","partnerId":"some_other_trainee","body":"hi"}'
```
Expected: `409` with `{"error":"Not a valid chat partner"}`.

- [ ] **Step 7: Commit**

```bash
git add app/api/chat
git commit -m "Add chat API routes: dashboard, thread, actions, ably-token"
```

---

### Task 6: Chat UI components

**Files:**
- Create: `components/chat.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `ChatDashboard`/`ChatMessage`/`ChatRoom` (Task 1), the four `/api/chat/*` routes (Task 5), `channelNameFor` (Task 3, pure — safe to import client-side).
- Produces: `useChatRoster()`, `ChatFloatingBox`, `ChatListPage` — all consumed by Task 7's wiring into `gym-app.tsx`/`staff-portal.tsx`.

- [ ] **Step 1: Write `components/chat.tsx`**

```tsx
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
          💬{unreadCount > 0 && <span className="chat-pill-badge">{unreadCount}</span>}
        </button>
      )}
      {open && (
        <div className="chat-box">
          {activePartner ? (
            <ChatThread partner={activePartner} onBack={() => setActivePartnerId(null)} onSent={refresh} onClose={() => setOpen(false)} />
          ) : (
            <ChatRoomList partners={dashboard.partners} onSelect={setActivePartnerId} onClose={() => setOpen(false)} />
          )}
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
      {activePartner ? (
        <ChatThread partner={activePartner} onBack={() => setActivePartnerId(null)} onSent={refresh} />
      ) : (
        <ChatRoomList partners={dashboard.partners} onSelect={setActivePartnerId} />
      )}
    </div>
  );
}

function ChatRoomList({ partners, onSelect, onClose }: { partners: ChatRoom[]; onSelect: (id: string) => void; onClose?: () => void }) {
  return (
    <div className="chat-room-list">
      <div className="chat-box-head"><strong>Chats</strong>{onClose && <button onClick={onClose} aria-label="Close chat">×</button>}</div>
      {partners.map((partner) => (
        <button key={partner.id} className={`chat-room-row ${partner.unread ? "unread" : ""}`} onClick={() => onSelect(partner.id)}>
          <span className="chat-room-avatar">{initials(partner.name)}</span>
          <div><strong>{partner.name}</strong><small>{partner.lastMessage ?? "No messages yet"}</small></div>
          <time>{partner.lastMessageAt ? relative(partner.lastMessageAt) : ""}</time>
        </button>
      ))}
      {!partners.length && <p className="chat-empty">No chat partners yet.</p>}
    </div>
  );
}

function ChatThread({ partner, onBack, onSent, onClose }: { partner: ChatRoom; onBack: () => void; onSent: () => void; onClose?: () => void }) {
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
      <div className="chat-box-head"><button onClick={onBack} aria-label="Back to chat list">←</button><strong>{partner.name}</strong>{onClose && <button onClick={onClose} aria-label="Close chat">×</button>}</div>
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
```

- [ ] **Step 2: Append chat styles to `app/globals.css`**

Append at the end of `app/globals.css` (uses existing `--coral` lime-green accent for unread/active state and `--muted`/`--line` for read/grey state, matching the rest of the app's palette):

```css
.chat-floating{position:fixed;right:22px;bottom:22px;z-index:40}
.chat-pill{position:relative;width:52px;height:52px;border-radius:50%;border:0;background:var(--card);box-shadow:var(--shadow);font-size:22px;display:grid;place-items:center}
.chat-pill-badge{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:var(--coral);color:#0a0b0d;font-size:11px;font-weight:800;display:grid;place-items:center}
.chat-box{width:320px;height:420px;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);display:flex;flex-direction:column;overflow:hidden}
.chat-box-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line)}
.chat-box-head strong{flex:1}
.chat-box-head button{border:0;background:none;color:var(--ink);font-size:16px}
.chat-list-page{max-width:520px}
.chat-room-list{flex:1;overflow-y:auto;display:flex;flex-direction:column}
.chat-room-row{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);padding:12px 14px;text-align:left}
.chat-room-avatar{width:34px;height:34px;border-radius:50%;background:var(--muted);color:#0a0b0d;font-weight:800;display:grid;place-items:center;font-size:12px}
.chat-room-row.unread .chat-room-avatar{background:var(--coral)}
.chat-room-row.unread strong{color:var(--coral)}
.chat-room-row small{display:block;color:var(--muted);font-size:12px}
.chat-room-row time{color:var(--muted);font-size:11px}
.chat-thread{flex:1;display:flex;flex-direction:column;min-height:0}
.chat-messages{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.chat-message{max-width:80%;padding:8px 12px;border-radius:12px;font-size:13px;background:var(--muted);color:#0a0b0d}
.chat-message.from-me{align-self:flex-end;background:var(--coral)}
.chat-message.from-partner{align-self:flex-start}
.chat-compose{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line)}
.chat-compose input{flex:1;border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--paper);color:var(--ink)}
.chat-compose button{border:0;border-radius:10px;padding:8px 14px;background:var(--coral);color:#0a0b0d;font-weight:700}
.chat-empty{padding:20px;text-align:center;color:var(--muted);font-size:13px}
```

- [ ] **Step 3: Verify with typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add components/chat.tsx app/globals.css
git commit -m "Add chat UI: floating box, list page, and useChatRoster hook"
```

---

### Task 7: Wire chat into the trainee and staff portals, final verification

**Files:**
- Modify: `components/gym-app.tsx`
- Modify: `components/staff-portal.tsx`

**Interfaces:**
- Consumes: `useChatRoster`, `ChatFloatingBox`, `ChatListPage` (Task 6).
- Produces: nothing further — this is the final integration task.

- [ ] **Step 1: Wire into `components/gym-app.tsx`**

Add the import, alongside the existing store import:

```ts
import { useChatRoster, ChatFloatingBox, ChatListPage } from "@/components/chat";
```

Extend the `View` union (`components/gym-app.tsx:17`):

```ts
type View = "home" | "plan" | "schedule" | "progress" | "store" | "chat";
```

Add `"chat"` to `navItems` (`components/gym-app.tsx:25-29`), after `"store"`:

```ts
const navItems: { id: View; icon: string; label: string }[] = [
  { id: "home", icon: "⌂", label: "Home" }, { id: "plan", icon: "◫", label: "My plan" },
  { id: "schedule", icon: "◷", label: "Schedule" }, { id: "progress", icon: "↗", label: "Progress" },
  { id: "store", icon: "▣", label: "Store" }, { id: "chat", icon: "💬", label: "Chat" },
];
```

Inside `GymApp()`, add the hook call next to the other `useState`/hooks (after the `storeBusy` line, `components/gym-app.tsx:52`):

```ts
  const { dashboard: chatDashboard, refresh: refreshChat } = useChatRoster();
```

Add the chat view render, after the `"store"` view block (`components/gym-app.tsx:166`):

```tsx
      {view === "chat" && <section className="view active"><div className="page-heading"><div><p className="eyebrow">CHAT</p><h1>Messages</h1><p>Chat with your trainer and the gym manager.</p></div></div><ChatListPage dashboard={chatDashboard} refresh={refreshChat}/></section>}
```

Mount the floating box globally, right before the closing `</div>;` of the returned JSX (`components/gym-app.tsx:188-189`, immediately after the toast block):

```tsx
    {toast && <div className="toast show"><span>✓</span><p><strong>{toast.title}</strong><small>{toast.message}</small></p></div>}
    <ChatFloatingBox dashboard={chatDashboard} refresh={refreshChat}/>
  </div>;
```

- [ ] **Step 2: Wire into `components/staff-portal.tsx`**

Add the import, alongside the existing store import:

```ts
import { useChatRoster, ChatFloatingBox, ChatListPage } from "@/components/chat";
```

Add `"chat"` to both nav tuples (`components/staff-portal.tsx:22-23`):

```ts
const managerNav = [["home","⌂","Overview"],["registrations","◎","Registrations"],["allocations","⇄","Trainer allocation"],["inventory","▣","Inventory"],["chat","💬","Chat"]] as const;
const trainerNav = [["home","⌂","Today"],["schedule","◷","Schedule & availability"],["trainees","◉","Trainees"],["store","▣","Store"],["chat","💬","Chat"]] as const;
```

Inside `StaffPortal({role})`, add the hook call next to the other `useState`s (after the `storeData` line, `components/staff-portal.tsx:37`):

```ts
  const { dashboard: chatDashboard, refresh: refreshChat } = useChatRoster();
```

Add a `"chat"` view branch. Since `"chat"` is identical for both roles, handle it once in the shared `StaffPortal` render before delegating to `ManagerViews`/`TrainerViews` (`components/staff-portal.tsx:86`, replacing that line):

```tsx
      {!data ? <div className="portal-loading">Loading portal…</div> : view === "chat" ? <PortalPage eyebrow="MESSAGES" title="Chat" description="Chat with your trainer and the gym manager."><ChatListPage dashboard={chatDashboard} refresh={refreshChat}/></PortalPage> : role === "manager" && data.role === "manager" ? <ManagerViews data={data} view={view} onViewChange={setView} allocationFilter={allocationFilter} setAllocationFilter={setAllocationFilter} busy={busy} choices={trainerChoices} setChoices={setTrainerChoices} act={act} storeData={storeData as ManagerStoreData|null}/> : data.role === "trainer" ? <TrainerViews data={data} view={view} onViewChange={setView} availability={availability} setAvailability={setAvailability} setSelectedSession={setSelectedSession} selectedTrainee={selectedTrainee} setSelectedTrainee={setSelectedTrainee} act={act} storeData={storeData as PortalStoreData|null} busy={busy}/> : null}
```

Mount the floating box, right before the closing `</div>;` of the returned JSX (`components/staff-portal.tsx:90-91`, immediately after the toast block):

```tsx
    {toast&&<div className="toast show"><span>✓</span><p><strong>{toast}</strong><small>The portal has been updated.</small></p></div>}
    <ChatFloatingBox dashboard={chatDashboard} refresh={refreshChat}/>
  </div>;
```

- [ ] **Step 3: Verify with typecheck, lint, and the full test suite**

Run: `npm run typecheck && npm run lint && npm test`
Expected: no errors; all tests (including the 9 in `tests/chat-roster.test.ts`) pass.

- [ ] **Step 4: Full manual verification pass**

With `npm run dev` running and `ABLY_API_KEY` set in `.env.local`:

1. Log in as trainee (`trainee.test`) → floating chat pill visible; open it → room list shows the assigned trainer and the manager, both with zero messages.
2. Send a message to the trainer.
3. In a second browser (or incognito window), log in as trainer (`trainer.test`) → confirm the message appears in the trainer's chat room list/thread within a second or two (Ably), without a manual refresh.
4. Reload the trainee's page fully → confirm the sent message still shows (Postgres durability, not just Ably).
5. As the trainer, open the room → confirm it turns from green (unread) to grey (read) after opening.
6. Log in as manager (`manager.test`) → confirm the full trainer + trainee roster appears as chat rooms.
7. As the trainer, attempt to message a trainee not assigned to them by posting directly to the API:
   ```bash
   curl -s -X POST localhost:3000/api/chat/actions -H "Cookie: gym_session=<trainer session cookie>" -H "content-type: application/json" -d '{"action":"sendMessage","partnerId":"<foreign trainee id>","body":"hi"}'
   ```
   Expected: `409` with `{"error":"Not a valid chat partner"}`.
8. As the trainee, confirm they can message the manager directly (the PRD-gap fix) and the manager receives it live.

- [ ] **Step 5: Commit**

```bash
git add components/gym-app.tsx components/staff-portal.tsx
git commit -m "Wire chat floating box and list page into trainee and staff portals"
```

---

## Self-Review

**Spec coverage:** Every section of `docs/superpowers/specs/2026-07-28-chat-platform-design.md` maps to a task — data model → Task 2; roster/restriction resolution → Task 1 + Task 2 (roster export) + Task 4 (manager lookup); Ably delivery → Task 3 + Task 6 (client subscribe) + Task 4 (server publish); API routes → Task 5; UI → Task 6 + Task 7; testing → Task 1 + Task 3 (test file); verification → Task 7 Step 4 mirrors the spec's own Verification section line-for-line.

**Placeholder scan:** No "TBD"/"add appropriate error handling"/"similar to Task N" phrasing anywhere; every step has complete code or an exact command with expected output.

**Type consistency:** `ChatRole`/`ChatPartner`/`ChatRoom`/`ChatMessage`/`ChatDashboard` (Task 1) are the only types referenced by name across Tasks 2, 4, 5, 6 — checked no renamed variants slipped in (e.g. `ChatDashboard` consistently includes `userId`, used by both `chatRepository.dashboard` in Task 4 and `useChatRoster`'s Ably subscribe logic in Task 6, which needs `dashboard.userId` to compute its own channel names). `chatActionSchema`/`ChatAction` (Task 1) used identically in Task 4's `act` signature and Task 5's route. `validPartners` signature (Task 1) matches its only two call sites (Task 4's `resolvePartners`, and the Task 1 tests).
