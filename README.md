# Form — Gym Application

A full-stack TypeScript implementation of the v1 product in
[`prd/v1_basic_app.md`](prd/v1_basic_app.md).

## Technical choices

- **Framework policy:** Use the newest stable framework releases from the
  official `latest` channel; do not use beta, release-candidate, or canary builds.
- **Package policy:** Use the newest stable mutually compatible releases. Current
  runtime baseline: Next.js 16.2, React 19.2, Zod 4.4, and Neon Serverless 1.1.
  ESLint 9.39 and TypeScript 6.0 are the newest releases supported by the stable
  Next.js lint plugin chain; their next majors are not yet mutually compatible.
- **Framework:** Next.js App Router. It keeps the React frontend and TypeScript
  backend route handlers in one deployable application, reducing v1 operational
  and maintenance overhead.
- **Database:** Neon Postgres. Its free tier is enough for an early product and
  preserves a standard PostgreSQL migration path. The app falls back to demo data
  when `DATABASE_URL` is not configured.
- **Validation:** Zod at every write API boundary.
- **Cache:** An asynchronous Redis-shaped `Cache` interface backed by
  `MemoryCache`. A Redis adapter can replace it without changing repositories.
- **Images:** AI-generated exercise guides, optimized by Next.js at runtime.
- Use the newest stable version of frameworks and packages

## Run locally

```bash
npm install
cp .env.example .env.local # optional: add a Neon DATABASE_URL
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verify

```bash
npm run typecheck
npm test
npm run build
```

## Database

Create a free Neon project, put its connection string in `.env.local`, then run
[`database/001_initial.sql`](database/001_initial.sql) in Neon&apos;s SQL editor.
Without a database connection the complete UI remains usable with seeded demo
data; writes are cached for the process lifetime.

## Included v1 flows

- First-run member details, body condition, experience, and training goal
- Monthly/yearly subscriptions, pay-per-visit, and trainer-inclusive plans
- Personalized program, per-visit workouts, weekly schedule, and progress
- Personal trainer booking and rescheduling
- Guided exercises with descriptions, sets, reps, rest, equipment, and consistent
  primary/secondary muscle illustrations
