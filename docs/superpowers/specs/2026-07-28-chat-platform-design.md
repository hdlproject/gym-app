# Chat Platform Design

Spec for the "Chat Platform" half of `prd/v5_communication_channel.md`. The "Notification" half is a separate subsystem (different data model, different UI surface — broadcast + badge, no restrictions) and gets its own spec after this one ships.

## Goal

Bidirectional unicast chat between manager, trainers, and trainees, per `prd/v5_communication_channel.md`'s Chat Platform section, with one PRD update agreed during design: trainees can also chat the manager (the PRD's original rules were asymmetric — the manager could already reach every trainee, but a trainee had no way back to the manager).

### Restriction rules (final)

- Manager ↔ all trainers, all trainees
- Trainer ↔ all trainers, and only trainees where `trainerId === trainer's own userId`
- Trainee ↔ their assigned trainer (if any) + the manager

## Data model

New file `database/016_chat.sql`, following the existing raw-SQL style (`TEXT`/`UUID` primary keys, `CHECK` constraints, `TIMESTAMPTZ DEFAULT NOW()`):

```sql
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

Real Postgres tables, not the `app_state` JSONB blob used by v2/v3b — chat needs the same durability/read-your-writes guarantees as `store`'s tables, not the demo-shortcut blob pattern.

No `chat_rooms` table. A room is identified by the pair `(userId, partnerId)`; the PRD has no group chat, so a surrogate room id would be an unused abstraction. A room's existence is derived live from the restriction rules (see "Room existence" below), not from row presence.

**Unread definition:** a message from `partner_id` to `user_id` is unread if `created_at > chat_reads.last_read_at` for that `(user_id, partner_id)` pair, or if no `chat_reads` row exists yet for that pair (never opened = everything from partner is unread).

**Read semantics:** opening a room (in the floating box or the list page) immediately upserts `chat_reads(user_id, partner_id, last_read_at = NOW())`, marking all currently-visible messages from that partner as read. No scroll-to-bottom or delay requirement.

**Room existence:** every valid partner (per the restriction rules) always appears in the room list, even with zero messages exchanged — there is no separate "start a new chat" step. The first message sent just becomes that pair's first `chat_messages` row.

## Roster / restriction resolution

Chat's partner lists must be computed from real session identity (`session.userId`, `session.role` from `lib/auth/session.ts`'s `AppSession`), not from `v2Repository`'s existing hardcoded `"trainer_maya"`/`"member_demo"` filters in `dashboard()`. Investigation confirmed the underlying data is not actually hardcoded — `V2State.trainers: TrainerOption[]` and `V2State.trainees: PortalTrainee[]` (with `trainerId`/`trainerName` links) are a genuine multi-entity roster; only `dashboard()`'s literal-string filters are a demo shortcut. Chat bypasses that shortcut entirely by reading the roster directly.

One small additive, read-only export to `lib/v2/repository.ts` (no changes to existing `dashboard`/`act` logic):

```ts
async roster() { const state = await getState(); return { trainers: state.trainers, trainees: state.trainees }; }
```

The Manager has no representation in the v2 blob at all (`UserRole` is the only trace of "manager" in `lib/v2/domain.ts`) — it exists only as the single `auth_users` row with `role = 'manager'`. `lib/chat/repository.ts` queries `auth_users` directly for that row's `linked_id`/`display_name` to resolve the manager's chat identity, rather than hardcoding a magic id string.

`lib/chat/roster.ts` — pure function (no DB/network), mirrors the style of `lib/store/suggestions.ts` / `lib/training/catalog.ts`:

```ts
function validPartners(session: AppSession, roster: {trainers, trainees}, manager: {id,name}): ChatPartner[]
```

Implements the restriction rules above. Testable in isolation without a database.

## Delivery: Ably (pub/sub), Postgres as source of truth

Investigated WebSocket/SSE first: this app deploys via Vercel (per the existing deployment scripts), whose serverless functions are stateless and can't hold a persistent WebSocket connection at all; Cloudflare Workers' free tier can accept a WS connection but needs paid Durable Objects for real multi-client fan-out. Plain 5s polling (the pattern used everywhere else in this app — v2/v3b/store dashboards) was the zero-dependency default, but the user opted for a pub/sub service for instant delivery: **Ably, free tier.**

Postgres remains authoritative (reload, full-history fetch on mount) — Ably is the push transport, not the datastore. This avoids depending on a third party for durability.

- Server publishes to Ably channel `chat:<sortedPair(userA, userB)>` immediately after a `chat_messages` insert succeeds, using the `ably` npm package with a server-only `ABLY_API_KEY` env var.
- `app/api/chat/ably-token/route.ts` — `GET`, session-gated (`requireRequestRole`), mints a capability-scoped Ably token request (subscribe-only, restricted to the caller's own valid-partner channels, computed via `validPartners`) so the raw API key never reaches the client.
- Client uses the Ably JS SDK with that token to subscribe to its partner channels, appending incoming messages live and reordering the room list.
- A 15s background poll of `/api/chat/dashboard` remains as a safety net for missed events (dropped connection, backgrounded tab) — cheap insurance, not the primary delivery path.

## API routes

Same Zod-validated action-dispatch shape as every other module (`app/api/v2/actions/route.ts`, `app/api/store/actions/route.ts`):

- `app/api/chat/dashboard/route.ts` — `GET`, `requireRequestRole(request, ["manager","trainer","trainee"])` → `{ role, partners: [{ id, role, name, lastMessage, lastMessageAt, unread }] }`, one entry per valid partner from `validPartners`.
- `app/api/chat/thread/route.ts` — `GET ?partnerId=` → last 50 messages between the session user and `partnerId`, ascending by `created_at`. No pagination (PRD doesn't request message history depth beyond "last message" in the list). *Skipped: older-message pagination — add if a real conversation exceeds 50 messages.*
- `app/api/chat/actions/route.ts` — `POST`, `chatActionSchema.safeParse` (discriminated union):
  - `sendMessage { partnerId, body }` — validates `partnerId` is in the session's `validPartners` result before inserting (this is where the restriction is actually enforced, not just in the UI), then publishes to Ably.
  - `markRead { partnerId }` — upserts `chat_reads`.
- `app/api/chat/ably-token/route.ts` — `GET`, as described above.

## UI

New file `components/chat.tsx` (mirrors `components/store.tsx` as an imported-elsewhere component):

- `ChatFloatingBox` — hidden pill in the corner; click expands to the room list first; clicking a room opens its thread in the same popup with a back arrow to return to the list (per approved design). Textbox at the bottom of the thread view for typing/sending.
- `ChatListPage` — the same room list as a full page (green when unread from partner, grey otherwise), navigable from a new `"chat"` nav entry.
- Both driven by one `useChatRoster` hook: initial `/api/chat/dashboard` fetch, Ably subscribe to partner channels, 15s fallback poll, shared by both surfaces so there's one source of live state instead of two divergent pollers.

Wired additively (no rewrites) into:
- `components/gym-app.tsx` (trainee): mount `ChatFloatingBox` globally in the portal shell; add `"chat"` to the `View` union / `navItems` rendering `ChatListPage`.
- `components/staff-portal.tsx` (trainer + manager): same floating box mount; add a `"chat"` entry to both `trainerNav` and `managerNav` rendering `ChatListPage`.

## Testing

`tests/chat-roster.test.ts` — plain `node:test`, no DB, matching `tests/store.test.ts`'s style:
- `validPartners` for all three roles, including the trainee-has-no-trainer-yet edge case (partner list = manager only).
- `chatActionSchema` validation: empty body, body over 2000 chars, invalid partnerId shape, unknown action.

## Explicitly out of scope

- Notification (broadcast + badge) — separate spec, next. It will also use Ably for push delivery (same account/API key, a `notifications:<userId>` channel per recipient instead of a per-pair chat channel), so the app has one pub/sub provider total rather than picking a second one later.
- Message editing/deletion, attachments, typing indicators, read receipts beyond the single green/grey room state — none requested by the PRD.
- Pagination beyond the last 50 messages per thread.

## Verification

1. `npm run db:migrate` (or `npm run infra:migrate`) applies `016_chat.sql`.
2. `npm test` — new `chat-roster.test.ts` plus existing suite stays green.
3. `npm run typecheck` and `npm run lint`.
4. Manual pass with `npm run dev`: log in as trainee → floating box shows trainer + manager as rooms with zero messages; send a message, confirm it appears instantly for a second session logged in as that trainer (Ably) and also survives a full page reload (Postgres); confirm room turns grey after opening; log in as manager → confirm full trainer+trainee roster visible; confirm a trainer cannot message a trainee not assigned to them (try posting `sendMessage` with a foreign trainee's id directly against the API, expect 409).
