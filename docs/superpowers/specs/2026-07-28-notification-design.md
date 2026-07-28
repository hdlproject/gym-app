# Notification Design

Spec for the "Notification" half of `prd/v5_communication_channel.md`. The "Chat Platform" half already shipped (`docs/superpowers/specs/2026-07-28-chat-platform-design.md`), including the decision to reuse one Ably account for both subsystems.

## Goal

Unidirectional broadcast from manager to trainers/trainees, per the PRD's Notification section: manager composes a message, picks an audience, sends it; every targeted trainer/trainee gets a badge that turns green on arrival and back to normal once opened. No per-recipient targeting, no read receipts back to the sender, no reply.

### Decisions made during brainstorming

- **Audience is a picker, not always-everyone**: manager chooses one of `all` / `trainers` / `trainees` per notification (not a single implicit broadcast-to-everyone).
- **Manager's Notification Page shows sent history**, not just a bare compose form: the compose form sits above a list of previously sent notifications (body, audience, time sent).
- **Manager is sender only, never a recipient.** The PRD's badge requirement applies to "manager, trainer and trainee," but no audience value ever targets the manager — their own badge stays permanently empty. This isn't special-cased in code; it falls out of the audience matcher naturally.

## Data model

New file `database/017_notifications.sql`, following the existing raw-SQL style (`TEXT`/`UUID` primary keys, `CHECK` constraints, `TIMESTAMPTZ DEFAULT NOW()`):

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

Real Postgres tables, same reasoning as chat's `016_chat.sql` — durable, not the `app_state` JSONB blob.

**Unread definition:** a notification is unread for `user_id` if it's within that user's audience (see matcher below) AND `created_at > notification_reads.last_read_at`, or if no `notification_reads` row exists yet (never opened = everything unread). Single per-user timestamp, no partner dimension — this is broadcast, not a pairwise chat, so `chat_reads`' `(user_id, partner_id)` composite key collapses to a plain `user_id` primary key here.

**Read semantics:** opening the badge dropdown upserts `notification_reads(user_id, last_read_at = NOW())`, same trick as chat — every currently-visible item goes grey; a notification sent after that moment shows green again.

## Audience matching

`lib/notifications/audience.ts` — pure function, no DB/network, mirrors `lib/chat/roster.ts`'s style:

```ts
export function audienceIncludes(role: "trainer" | "trainee", audience: "all" | "trainers" | "trainees"): boolean {
  if (audience === "all") return true;
  return audience === (role === "trainer" ? "trainers" : "trainees");
}
```

Used both to decide which recipient ids get an Ably publish on `send`, and to filter which notifications a given trainer/trainee sees when computing their dashboard/badge state.

## API routes

Same Zod-validated action-dispatch shape as chat/store:

- `app/api/notifications/dashboard/route.ts` — `GET`, `requireRequestRole(request, ["manager","trainer","trainee"])`.
  - Manager → `{ role: "manager", sent: Notification[] }` — last 50 notifications of any audience, newest first (sent history).
  - Trainer/trainee → `{ role, items: (Notification & { unread: boolean })[], unreadCount }` — last 20 notifications where `audienceIncludes(role, audience)`, newest first.
- `app/api/notifications/actions/route.ts` — `POST`, `notificationActionSchema.safeParse` (discriminated union):
  - `send { body, audience }` — manager only (checked against `session.role`, 403 otherwise); resolves recipient ids via `v2Repository.roster()` (same source chat already reads) filtered by `audienceIncludes`, inserts the row, then publishes to each recipient's own Ably channel.
  - `markRead {}` — all 3 roles; upserts `notification_reads`. No id/partnerId needed, it's a single per-user watermark.
- `app/api/notifications/ably-token/route.ts` — `GET`, session-gated, mints a token scoped to exactly one channel: `notifications:<session.userId>`.

## Delivery: separate Ably client from chat

`lib/notifications/ably.ts` — own small module, **not** sharing chat's `Ably.Realtime` connection or token route:

```ts
export function notificationChannelFor(userId: string) { return `notifications:${userId}`; }
export async function publishNotification(userId: string, notification: Notification) { /* same best-effort publish pattern as lib/chat/ably.ts */ }
export async function mintTokenRequest(userId: string) { /* capability = { [notificationChannelFor(userId)]: ["subscribe"] } */ }
```

Reasoning: mirrors chat's already-shipped, already-tested pattern exactly (own token route, own hook, own `Ably.Realtime` instance) rather than extending chat's capability/token to cover a second concern. Costs one extra browser-side Ably connection per active tab; buys zero touch to chat's already-working code. Postgres stays authoritative either way — Ably is push transport only, with the same 15s poll fallback chat uses for missed events.

## UI

New file `components/notifications.tsx` (mirrors `components/chat.tsx`'s split):

- `useNotificationBadge()` — hook, same shape as `useChatRoster`: initial `/api/notifications/dashboard` fetch, Ably subscribe to the one `notifications:<userId>` channel, 15s fallback poll.
- `NotificationBadge` — icon + green dot when `unreadCount > 0`, mounted in the topbar for all 3 roles:
  - `components/gym-app.tsx` (trainee): replaces the existing placeholder `♢` icon-button (currently wired to a fake local toast).
  - `components/staff-portal.tsx` (manager + trainer): net-new element — this topbar currently has no notification icon at all, only the session pill and logout button.
  - Click opens a dropdown of the last 20 items (green/grey per-item per the unread definition above); opening it fires `markRead`.
- `NotificationComposePage` — manager only. New nav entry `["notifications", "🔔", "Notifications"]` added to `managerNav` in `staff-portal.tsx`, rendering: compose form (body textarea + all/trainers/trainees radio picker + send button) above the sent-history list (body, audience badge, relative sent time).

Manager's own `NotificationBadge` renders but is permanently empty (see "decisions made" above) — no special-case code, just a consequence of `audienceIncludes` never matching a manager.

## Testing

`tests/notifications.test.ts` — plain `node:test`, no DB, matching `tests/chat-roster.test.ts`'s style:
- `audienceIncludes` for all role × audience combinations (6 cases).
- `notificationActionSchema` validation: empty body, body over 2000 chars, invalid audience value, unknown action.

## Explicitly out of scope

- Read receipts back to the sender, per-recipient targeting, editing/deleting a sent notification — none requested by the PRD (`"No 'read message' feature is necessary right now"`).
- Pagination beyond the last 20 (badge) / 50 (sent history) items.
- Sharing one Ably connection between chat and notifications — see "Delivery" above for why this was decided against for now.

## Verification

1. `npm run db:migrate` (or `npm run infra:migrate`) applies `017_notifications.sql`.
2. `npm test` — new `notifications.test.ts` plus existing suite stays green.
3. `npm run typecheck` and `npm run lint`.
4. Manual pass with `npm run dev`: log in as manager → Notifications page, send a `trainers`-only notification; confirm it does NOT appear in a trainee session's badge but DOES appear (green) in a trainer session's badge, live via Ably in a second session and also after a full reload (Postgres); open the trainer's badge, confirm it turns grey; confirm manager's own badge stays empty throughout; confirm sent-history list shows the notification with its audience label.
