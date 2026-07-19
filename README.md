# Form — Gym Application

A full-stack TypeScript implementation of the v1 product in
[`prd/v1_basic_app.md`](prd/v1_basic_app.md).

## Technical choices

- **Framework policy:** Use the newest stable framework releases from the
  official `latest` channel; do not use beta, release-candidate, or canary builds.
- **Package policy:** Use the newest stable mutually compatible releases. Current
  runtime baseline: Next.js 16.2, React 19.2, Zod 4.4, and Postgres.js 3.4.
  ESLint 9.39 and TypeScript 6.0 are the newest releases supported by the stable
  Next.js lint plugin chain; their next majors are not yet mutually compatible.
- **Framework:** Next.js App Router. It keeps the React frontend and TypeScript
  backend route handlers in one deployable application, reducing v1 operational
  and maintenance overhead.
- **Database:** Neon Postgres. Its free tier is enough for an early product and
  preserves a standard PostgreSQL migration path. The app falls back to demo data
  when `DATABASE_URL` is not configured.
- **Validation:** Zod at every write API boundary.
- **Persistence:** PostgreSQL is the source of truth for operational app data.
  Memory is used only as a short-lived cache/read accelerator.
- **Cache:** An asynchronous Redis-shaped `Cache` interface backed by
  `MemoryCache`. A Redis adapter can replace it without changing repositories.
- **Images:** AI-generated exercise guides, optimized by Next.js at runtime.
- Use the newest stable version of frameworks and packages

## Run locally

Prerequisites: Node.js 20.9 or newer, npm, and Docker Desktop with Docker Compose.

1. Install dependencies and create the local environment file:

```bash
npm install
cp .env.example .env.local
```

2. Start PostgreSQL and wait for it to become healthy:

```bash
npm run infra:up
```

3. Start the application:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). PostgreSQL is available on
`localhost:5432` using the credentials in `.env.local`.

Test login accounts are seeded by the migrations. Passwords are stored in the
database as `scrypt` hashes, not plaintext.

| Role | Username | Password |
| --- | --- | --- |
| Manager | `manager.test` | `ManagerTest!2026` |
| Trainer | `trainer.test` | `TrainerTest!2026` |
| Trainee | `trainee.test` | `TraineeTest!2026` |

`infra:up` starts PostgreSQL, waits until it is healthy, and applies every pending
migration in [`database`](database). Compose and Next.js share the settings in
`.env.local`. Data is kept in a named Docker volume between restarts.

```bash
npm run infra:logs   # follow PostgreSQL logs
npm run infra:migrate # apply pending migrations to the current database
npm run infra:down   # stop infrastructure and keep its data
npm run infra:reset  # stop infrastructure and delete local database data
```

Stop the Next.js development server with `Ctrl+C`, then run `npm run infra:down`
when the local database is no longer needed.

## Verify

```bash
npm run typecheck
npm test
npm run build
```

## Database

Docker Compose provides PostgreSQL 18.4 for local development. For production,
create a Neon/Postgres database and set `DATABASE_URL` to its connection string.
The app requires a database connection because auth, membership, booking,
trainer, trainee, generated plan, performance, and active workout state must not
vanish on restart.

Apply migrations without Docker:

```bash
npm run db:migrate
```

Redis is not required yet: the Redis-shaped cache contract currently uses its
in-memory implementation only to speed up reads.

## Deploy to Vercel

Prerequisites:

1. Create a Vercel project for this repository.
2. Create a production Postgres database, for example Neon.
3. Add these Vercel environment variables:

```bash
DATABASE_URL=postgresql://...
AUTH_SESSION_SECRET=replace-with-a-long-random-string
V3B_AI_URL=https://api.openai.com/v1/chat/completions
V3B_AI_API_KEY=replace-me
V3B_AI_MODEL=gpt-4o-mini
V3B_AI_TIMEOUT_MS=10000
```

For local deploy commands, export the same production `DATABASE_URL` and
`AUTH_SESSION_SECRET` in your shell, then run:

```bash
npm run deploy:preview
npm run deploy:prod
```

The deploy script runs typecheck, lint, production build, database migrations,
then `vercel deploy`. If you prefer to deploy from Vercel Git integration, run
`npm run db:migrate` manually against the production database before the first
deployment and whenever new migration files are added.

## V3B cloud exercise generator

The trainer can generate a single-session exercise menu for an assigned trainee
from **Trainee management → Plan**. Generation uses the trainee's stored session
duration, trainer-assigned experience, and trainer-recorded performance. The
trainer can edit the generated exercise rows and publish the complete menu with
one **Save plan** action.

Configure the AI API in `.env.local` to enable cloud generation:

```bash
V3B_AI_URL=https://api.openai.com/v1/chat/completions
V3B_AI_API_KEY=replace-me
V3B_AI_MODEL=gpt-4o-mini
V3B_AI_TIMEOUT_MS=10000
```

Credentials are read only on the server. If the provider is absent, unavailable,
or returns invalid output after validation, generation returns an error instead
of silently falling back.

## Included v1 flows

- First-run member details, body condition, experience, and training goal
- Monthly/yearly subscriptions, pay-per-visit, and trainer-inclusive plans
- Personalized program, per-visit workouts, weekly schedule, and progress
- Select 1–3 of thirteen personalized purposes spanning strength, body
  composition, running, football, swimming, combat, racket sports, and recovery
- Personal trainer booking and rescheduling
- Guided exercises with descriptions, sets, reps, rest, equipment, and consistent
  primary/secondary muscle illustrations
