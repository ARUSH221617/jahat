# Jahat Platform Code Guidelines & Engineering Conventions

This document establishes the mandatory coding standards, architectural conventions, and engineering rules across all packages, applications, and services in the Jahat repository.

---

## 1. General Monorepo Principles

1. **Package Manager**: Exclusively use `pnpm` (version 10.x). Never run `npm` or `yarn`. Do not commit `package-lock.json` or `yarn.lock`.
2. **Orchestration**: Turborepo manages the build pipeline (`turbo.json`). Tasks declare explicit inputs, outputs, and dependencies (`^build`).
3. **YAGNI & Simplicity**:
   - Write the minimum working code. Do not introduce abstractions for single-use cases.
   - Deletion over addition; shortest working diff wins.
   - Mark deliberate simplifications with a `// ponytail: [limit] upgrade path: [next step]` comment.
4. **Imports & Aliasing**:
   - Web application: `@/*` resolves to `apps/web/src/*`.
   - Shared packages: Use monorepo package imports `@jahat/api-contracts`, `@jahat/shared-types`, `@jahat/config`.
   - Node backend services: Pure ESM modules requiring explicit `.js` extensions on local imports (e.g., `import { db } from "./db.js";`).

---

## 2. TypeScript & Node.js Guidelines (`core-api`, `ai-service`, `web`)

### 2.1 Typing & Nullability
- **Strict Mode**: `strict: true` is non-negotiable in all `tsconfig.json` configurations.
- **No `any`**: Explicitly avoid `any`. Use `unknown` with type guards or schemas (`zod` / `valibot`) for unvalidated boundaries.
- **DTOs & Schemas**: Public API contracts must use validated schemas generated in `packages/api-contracts` or defined in `packages/shared-types`.

### 2.2 Error Handling & Responses
- In Fastify services (`core-api`, `ai-service`), uncaught exceptions must route through the central `errorHandler`.
- API endpoints must return uniform envelopes:
  ```typescript
  // Success
  return reply.send({ success: true, data: result });

  // Controlled Error
  return reply.status(400).send({
    success: false,
    error: "INVALID_INPUT",
    message: "رمز یکبار مصرف وارد شده معتبر نیست."
  });
  ```
- **Never crash the process**: Always catch async promises at boundary handlers.

### 2.3 Redis & Queue Safety Mandate
- **Socket Drop Protection**: Every `new Redis(...)` or `createClient()` instance **MUST** attach an explicit `.on("error", ...)` handler immediately upon instantiation:
  ```typescript
  const redis = new Redis(process.env.REDIS_URL!);
  redis.on("error", (err) => {
    logger.error("Redis connection error caught:", err);
  });
  ```
- **BullMQ Workers**: All workers must define concurrency limits, backoff strategies (`exponential`, 3 attempts), and attach `worker.on("failed", ...)` listeners.

---

## 3. Flutter & Dart Guidelines (`apps/jahat_app`)

### 3.1 Architectural Layers
The Flutter application strictly follows Clean Architecture:
```
apps/jahat_app/lib/
├── config/             # Themes, routes, constants, environment
├── core/               # Network clients, interceptors, error types, utils
├── data/               # SQLite DAOs, local models, remote data sources
├── domain/             # Entities, repository interfaces, use-cases
├── providers/          # Riverpod state notifiers and stream providers
├── pages/              # Screen containers and navigators
└── widgets/            # Reusable UI components and visual primitives
```

### 3.2 State Management & Hooks
- Use `hooks_riverpod` with `NotifierProvider` and `AsyncNotifierProvider`.
- Use `flutter_hooks` inside leaf widgets for local UI ephemeral state (text editing controllers, animation controllers, scroll listeners).
- Avoid bloated `StatefulWidget` classes when `HookConsumerWidget` achieves clean lifecycle management.

### 3.3 The Zero-Mock Policy
Every screen, modal, and major data container **MUST** explicitly implement 4 distinct states before being approved for release:
1. **Loading State**: Animated shimmer skeleton matching the target screen geometry. Never a generic spinner.
2. **Empty State**: Contextual Persian empty-state illustration, explanatory label, and primary call-to-action button.
3. **Error State**: Actionable Persian error description, error code badge, and an explicit "تلاش مجدد" (Retry) action.
4. **Offline State**: Visual indicator badge ("حالت آفلاین"), serving cached SQLite entities from the local database.

### 3.4 Local Persistence & DAOs
- Database interactions leverage SQLite via `sqflite_common_ffi`.
- Entities must be accessed through dedicated Data Access Objects (`UserProgressDao`, `CourseCacheDao`, `ChatDao`).
- All local mutations that need backend propagation must be logged to `sync_queue` table with monotonic sequence IDs.

---

## 4. Database & Prisma Conventions (`core-api`)

1. **Single Source of Truth**: The Prisma schema resides at `server/core-api/prisma/schema.prisma`. Other packages must consume generated client types or share the engine.
2. **No Raw Queries in UI**: Next.js Server Components, Server Actions, and Flutter screens must never issue raw database queries. All queries must pass through `core-api` or `src/lib/db.ts` repositories.
3. **Migrations**:
   - Always create migrations using `pnpm db:migrate` with descriptive names.
   - Never edit existing, applied migration SQL files manually.
   - Seed scripts must remain idempotent (`db/seed.ts`).
4. **PostgreSQL Extensions**:
   - `pgvector` extension must be enabled for semantic embeddings (`vector(1536)`).

---

## 5. Testing & Quality Assurance

- **Unit & Contract Tests**: Jest for backend services (`server/core-api`, `server/ai-service`) and TypeScript packages. Flutter unit/widget tests inside `apps/jahat_app/test/`.
- **E2E Tests**: Playwright suites under `tests/e2e/` covering end-to-end user journeys (cart checkout, video player, login).
- **Format & Linting**: ESLint flat config (`eslint.config.mjs`) and Dart analysis options (`analysis_options.yaml`). Code must pass `pnpm lint` and `flutter analyze`.
