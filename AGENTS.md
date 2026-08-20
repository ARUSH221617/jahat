# Repository Guidelines

## Overview

This is **jahat** (`package.json` name), a Next.js App Router (Next 16, React 19) application written in TypeScript for the "جهت" educational institute. It is a RTL Persian platform: course catalog and sales, blog with a rich text editor (Lexical/ProseMirror), an admin panel, user dashboard, chat with AI agents, and an artifacts system. Styling is Tailwind CSS 4 with shadcn/ui primitives. Data lives in PostgreSQL (Prisma ORM), with Redis (BullMQ) for queues and Vercel Blob for file storage. Use `pnpm` — the repo has `pnpm-lock.yaml` and a `pnpm-workspace.yaml` (pnpm 10; do not run `npm install`).

## Project Structure

- `src/app/` — App Router route groups `(admin)`, `(agent)`, `(auth)`, `(blog)`, `(dashboard)`, `(default)`, plus `api/` endpoints.
- `src/components/` — reusable UI, feature, admin, blog, and agent components; primitives live in `src/components/ui/`.
- `src/lib/` — shared logic (auth, db, redis, queue, s3-storage, validations, settings, zarinpal).
- `src/services/` — third-party integrations (AuthService, BaleOtp, Melipayamak).
- `src/hooks/`, `src/types/`, `src/artifacts/` — hooks, type declarations, artifact definitions.
- `prisma/` — `schema.prisma` plus migrations; `db/` — seed (`db/seed.ts`) and legacy artifacts.
- `tests/` — Jest tests; `tests/e2e/` and `tests/routes/` are Playwright suites (see `playwright.config.ts`).
- `docs/` — `design.md` (architecture), `structure.md`, and `v1/`, `v2/`, `v3/` plans, PRDs, and tasks.

Use `@/` imports for `src/` (mapped in `tsconfig.json` and `jest.config.js`).

## Dev Environment

- Node + pnpm are required. The project targets PostgreSQL and expects the `.env` file to hold real secrets: `DATABASE_URL`, `NEXTAUTH_SECRET`, `JWT_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_BASE_URL`, `OPENROUTER_API_KEY`, `BLOB_STORE_ID`, `BLOB_READ_WRITE_TOKEN`, `ZARINPAL_MERCHANT_ID`, `BALE_GATEWAY_USERNAME`, `BALE_GATEWAY_PASSWORD`, `REDIS_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. The committed `.env.example` only lists a subset — treat `.env` / `.env.local` (both gitignored) as the source of truth.
- For a local database, `docker-compose.yml` runs `postgres:16-alpine` on port 5432 (`jahat-postgres`, user/pass/db all `postgres`). `.env` (not the compose file) sets `DATABASE_URL`.

## Build, Test, and Development Commands

- `pnpm dev` — starts Next.js on port 3000.
- `pnpm build` — runs `prisma generate` then `next build --webpack` and copies static assets into `.next/standalone` (the app runs as a standalone server).
- `pnpm start` — runs `.next/standalone/server.js` (only valid after `pnpm build`).
- `pnpm lint` — runs `next lint`.
- `pnpm test` — runs Jest, which ignores `tests/e2e/` and `tests/routes/`.
- `pnpm exec playwright test` — runs the Playwright `e2e` and `routes` projects. `playwright.config.ts` starts `pnpm dev` automatically via `webServer` and reads `.env.local`. Route and page tests use `NEXT_PUBLIC_BASE_URL` for absolute URLs.
- `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:push`, `pnpm db:seed`, `pnpm db:studio`, `pnpm db:reset` — Prisma operations (`prisma.config.ts` points `seed` at `tsx db/seed.ts`; `db:seed` is run as `prisma db seed`).

## Conventions

- Two-space indentation; double quotes; semicolons; named exports. PascalCase component files (`CourseCard.tsx`), camelCase functions/variables, `use-*.ts(x)` hooks, Next.js route files (`page.tsx`, `layout.tsx`, `route.ts`).
- ESLint config disables many rules (`no-explicit-any`, `no-unused-vars`, `react-hooks/exhaustive-deps`, `no-console`, `no-debugger`, …) and `next.config.ts` sets `ignoreBuildErrors: true`, so lint and type errors are not a hard gate.
- API routes live under `src/app/api/<domain>/route.ts`; database access is centralized in `src/lib/db.ts` (avoid raw Prisma calls elsewhere).
- Route Authorization: Every new `/admin/*` route and `/api/admin/*` endpoint must be registered in `src/proxy.ts` under the relevant permission key (`hasPerm(...)`).
- Media Isolation & RBAC: Enforce user-scoped prefixes (`${userId}/`) in S3 queries when `media.viewAll` is false. Direct delete/edit must require `media.deleteDirect`/`media.editDirect`; otherwise route through `MediaAction` requests.
- Redis Error Handling: All `createClient()` or standalone Redis instances must have an explicit `.on("error", ...)` handler attached to avoid unhandled socket exceptions.
- Dates and UI copy are Persian/RTL (`date-fns-jalali`, `next-intl`); the README is written in Persian.
- Commits use the Conventional Commit style seen in git history: `feat(admin): …`, `fix: …`, `docs: …`. Keep them focused; no auto-commit without asking.

## Pitfalls

- `.env` and `.env.local` hold real credentials (Redis, Blob, Zarinpal, Bale gateway) — never print or commit them; only the placeholder `.env.example` is tracked.
- Prisma uses `engineType = "binary"` with a PostgreSQL datasource. Migrations must be created with `pnpm db:migrate`; do not hand-edit migration files, and `db/` SQLite files (`dev.db`) are legacy and gitignored.
- `next.config.ts` has `watchOptions.ignored = ["**/*"]` in dev, so webpack does not hot-reload changed files or discover newly added route directories (`page.tsx`) — restart `pnpm dev` after creating new routes or components.
- The root contains untracked local-only files (`IDEA.md`, `-p/`, `scratch/`) that are not part of the project; leave them alone.
- `pnpm build` is heavy (Prisma generate + webpack + standalone copy); prefer `pnpm dev` for iteration.
