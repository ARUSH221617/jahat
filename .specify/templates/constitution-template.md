# [PROJECT_NAME] Constitution

## Core Principles

### I. Modular Service Boundaries & Single Responsibility
[PRINCIPLE_1_DESCRIPTION]
<!-- Default: Each service maintains isolated responsibility. apps/web handles UI, SSR, and SEO; apps/jahat_app serves native mobile learning; server/core-api encapsulates Prisma DB models, transactions, and business logic; server/ai-service isolates LLMs, RAG, and background workers; server/transcoder-worker encodes HLS video. No raw database access from frontend clients. -->

### II. Strict Shared Contracts & Zero-Mock Integration
[PRINCIPLE_2_DESCRIPTION]
<!-- Default: Inter-service communication strictly adheres to shared schemas in packages/api-contracts and packages/shared-types. Every UI screen must implement all 4 states: Loading, Empty, Error, and Offline before production release (Zero-Mock Policy). -->

### III. RTL & Persian-First
[PRINCIPLE_3_DESCRIPTION]
<!-- Default: Native Persian right-to-left layout (dir="rtl", lang="fa"), IRANSans/IRANYekan typography, CSS logical properties. Video player seekbar and KaTeX formulas remain strictly LTR. Dates formatted via Jalali calendar. -->

### IV. Explicit Security & RBAC Enforcement
[PRINCIPLE_4_DESCRIPTION]
<!-- Default: All /admin routes and /api/admin endpoints verified by explicit permission guards (hasPerm). Media storage strictly isolated by user prefix (${userId}/*) with MediaAction approval gates. All Redis instances must attach explicit .on("error", ...) socket handlers. -->

### V. Simplicity & YAGNI Extremism
[PRINCIPLE_5_DESCRIPTION]
<!-- Default: Minimum code that works. Stdlib and native platform features over external dependencies. No speculative abstractions or boilerplate. Deletion over addition. Shortest working diff wins. -->

## Technical Constraints & Standards

[TECHNICAL_STANDARDS]
<!-- Default: pnpm workspaces + Turborepo; Next.js 16 (App Router) + React 19 + Tailwind CSS v4; Flutter 3.x + Riverpod + SQLite; Fastify 5 + PostgreSQL 16 (pgvector) + Prisma ORM; Redis 7 + BullMQ. -->

## Development Workflow & Quality Gates

[DEVELOPMENT_WORKFLOW]
<!-- Default: Conventional Commits; TypeScript strict type checks (turbo run check); Jest, Playwright, and Flutter unit tests; Secrets strictly in .env / .env.local (never committed). -->

## Governance

[GOVERNANCE_RULES]
<!-- Default: Constitution supersedes all other practices; All PRs and specs must verify compliance; Amendments require documented justification and approval. -->

**Version**: [CONSTITUTION_VERSION] | **Ratified**: [RATIFICATION_DATE] | **Last Amended**: [LAST_AMENDED_DATE]
