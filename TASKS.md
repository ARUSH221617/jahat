# Implementation Plan — Jahat v2 Architecture

Based on `v2 — PRD.md`, here is the breakdown of implementation tasks:

## Task 1: Phase 1 — Monorepo Restructuring & Turbo Setup
- Setup Turborepo (`turbo.json`, updated `pnpm-workspace.yaml`, root `package.json` scripts).
- Setup `packages/shared-types`, `packages/config`, and `packages/api-contracts`.
- Move Next.js frontend code to `apps/web`.
- Verify `apps/web` builds and runs cleanly in isolation.

## Task 2: Phase 2 — Extract Database & Setup `server/core-api`
- Create `server/core-api` with Fastify/TypeScript boilerplate.
- Move `prisma/` schema and migrations into `server/core-api/prisma`.
- Configure Prisma client, pgvector extension, seed scripts, and DB connection pooling in `server/core-api`.
- Create core database module and repository base.

## Task 3: Phase 3 — Migrate Auth, Business Logic & REST Endpoints into `core-api`
- Implement modules: `auth`, `users`, `roles`, `courses`, `chapters`, `exams`, `posts`, `media`, `analytics`, `health`.
- Setup OpenAPI specification generation (`swagger` / `openapi.json`).
- Implement JWT/session auth & scoped service middleware.
- Generate typed SDK in `packages/api-contracts` (Orval / openapi-typescript).
- Refactor `apps/web` to consume `core-api` via API client, forwarding auth tokens/cookies.

## Task 4: Phase 4 — Build `server/ai-service`
- Scaffold `server/ai-service` (Node.js + TypeScript).
- Implement multi-LLM routing with fallbacks & circuit breakers (OpenAI, Anthropic, DeepSeek/Ollama).
- Implement pgvector RAG retrieval & embedding pipeline.
- Implement synchronous AI endpoints: Chat/Tutor streaming, Quiz generation, Exam analysis.
- Connect `apps/web` AI clients to `server/ai-service` HTTP API / SSE streams.

## Task 5: Phase 5 — Asynchronous AI Background Jobs & Blog Pipeline
- Setup BullMQ queues & workers in `server/ai-service` (`ai.tutor`, `ai.quiz`, `ai.exam`, `ai.embedding`, `ai.blog.*`).
- Implement 4-stage blog generation engine (Topic Discovery, Research, Outline, Draft) with Quality Gates (Structural, SEO, Fact-check, Safety).
- Enforce idempotent job keys, retry policies with exponential backoff, token quotas, and cost controls.
- Provide internal webhook/API integration between `ai-service` and `core-api` (draft post creation).

## Task 6: Phase 6 — Strip Legacy Backend from `apps/web` & Infrastructure Hardening
- Remove `@prisma/client`, direct DB queries, and server-only AI logic from `apps/web`.
- Update `docker-compose.yml` (PostgreSQL + pgvector, Redis, MinIO, `apps/web`, `server/core-api`, `server/ai-service`).
- Setup Dockerfiles for each service and verify full end-to-end integration tests & CI pipelines.
