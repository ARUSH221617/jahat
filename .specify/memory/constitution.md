# Jahat Constitution

## Core Principles

### I. Modular Service Boundaries & Single Responsibility
Each package and service maintains isolated responsibility. `apps/web` manages UI, SSR, and SEO; `apps/jahat_app` serves native mobile learning; `server/core-api` encapsulates database models, transactions, and business logic; `server/ai-service` isolates heavy AI orchestration, RAG, and background generation; `server/transcoder-worker` handles HLS video processing. Direct database access from frontend clients is strictly prohibited; all state mutations must pass through typed API contracts.

### II. Strict Shared Contracts & Zero-Mock Integration
Inter-service communication must strictly adhere to shared TypeScript definitions and schemas defined in `packages/api-contracts` and `packages/shared-types`. Client integrations in web and mobile applications must target real backend endpoints with structured error handling and zero-crash fallbacks rather than volatile mock state.

### III. RTL & Persian-First
All user interfaces, typography, and content structures are built natively for Persian right-to-left layout (`dir="rtl"`, `lang="fa"`). Typography standardizes on IRANSans. Layouts must employ bidirectional CSS logical properties (`ms-*`, `pe-*`, `start-*`, `end-*`) rather than fixed left/right coordinates. Calendar operations and dates must use Jalali formatting (`date-fns-jalali`).

### IV. Explicit Security & RBAC Enforcement
Every administrative route (`/admin/*`) and administrative API endpoint (`/api/admin/*`) must be verified through explicit permission guards (`hasPerm(...)`). Media storage must enforce user-scoped path prefixes (`${userId}/`) and require distinct permission keys for direct deletion or modification. Redis instances must include an explicit `.on("error", ...)` handler to prevent unhandled socket dropouts.

### V. Simplicity & YAGNI Extremism
Code additions must prioritize the smallest working solution. Implement standard library and native platform capabilities before introducing external dependencies. Avoid speculative abstractions, factories for single instances, or unused boilerplate. Keep diffs focused, maintainable, and verifiable.

## Technical Constraints & Standards

- **Runtime & Workspace**: Node.js with `pnpm` workspaces (`pnpm-workspace.yaml`). Do not use `npm` or `yarn`.
- **Frontend Stack**: Next.js 16 (App Router), React 19, TypeScript strict mode, Tailwind CSS v4 with OKLCH color variables and shadcn/ui primitives.
- **Mobile Stack**: Flutter (Dart) inside `apps/jahat_app` adhering to idiomatic Clean Architecture / Riverpod patterns.
- **Backend & Database**: PostgreSQL 16 with Prisma ORM located in `server/core-api`. Migrations must be applied via Prisma migrate scripts (`pnpm db:migrate`).
- **Background Jobs & Queues**: Redis with BullMQ for asynchronous workloads, AI workers, and video transcoding jobs.
- **Payment & Telecom Integrations**: Zarinpal payment gateway and Bale/Melipayamak OTP SMS providers.

## Development Workflow & Quality Gates

- **Commit Conventions**: Conventional Commits format (`feat(scope): ...`, `fix(scope): ...`, `docs: ...`).
- **Code Health**: TypeScript type checks must pass across all packages (`turbo run check`).
- **Testing**: Jest for unit/integration logic; Playwright for end-to-end user journeys (`tests/e2e/`).
- **Secrets Management**: Secrets remain strictly within `.env` / `.env.local` and must never be committed to source control.

## Governance

This Constitution defines architectural standards and non-negotiable quality rules for the Jahat repository. All pull requests, feature specifications, and architectural plans must conform to these principles. Architectural changes or exceptions require updating this document with documented justification.

**Version**: 1.0.0 | **Ratified**: 2026-09-23 | **Last Amended**: 2026-09-23
