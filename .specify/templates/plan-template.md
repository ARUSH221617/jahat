# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]

**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

[Extract from feature spec: primary requirement + technical approach from research]

## Technical Context

**Language/Version**: TypeScript 5.x (Node 22 / React 19 / Next.js 16), Dart 3.6 / Flutter 3.x

**Primary Dependencies**: Fastify 5, Prisma ORM, BullMQ, Tailwind CSS v4, shadcn/ui, Riverpod, Dio

**Storage**: PostgreSQL 16 (with `pgvector` extension), Redis 7 (BullMQ), S3 / Vercel Blob

**Testing**: Jest (TypeScript unit/integration), Playwright (e2e web), Flutter test (mobile widgets/DAOs)

**Target Platform**: Web (Next.js SSR/RTL), Mobile (Android/iOS/Windows Flutter), Linux server (Docker)

**Project Type**: Monorepo full-stack platform (`apps/web`, `apps/jahat_app`, `server/core-api`, `server/ai-service`, `packages/*`)

**Performance Goals**: <200ms p95 API response, 60fps mobile animations, <2s video playback initiation

**Constraints**: RTL Persian-first, offline-capable mobile sync, WCAG 2.2 AA accessibility, Zero-Mock 4-state UI policy

**Scale/Scope**: Middle-school/high-school STEM students, 7th–9th grade mathematics, multi-role RBAC

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [ ] **Gate 1 (Modular Boundaries)**: Target code belongs to proper service (`apps/web`, `apps/jahat_app`, `server/core-api`, `server/ai-service`). No raw database access from client applications.
- [ ] **Gate 2 (Shared Contracts & Zero-Mock)**: New endpoints declared in `packages/api-contracts` or `packages/shared-types`. UI stories implement Loading, Empty, Error, and Offline states.
- [ ] **Gate 3 (RTL & Persian-First)**: Native RTL layout, IRANSans typography, CSS logical properties. Video seekbar and KaTeX formulas remain strictly LTR.
- [ ] **Gate 4 (Security & RBAC)**: Route permissions verified (`hasPerm`), media operations scoped to user directory (`${userId}/*`), Redis socket error handlers attached.
- [ ] **Gate 5 (YAGNI & Simplicity)**: Solution uses minimum viable abstractions. Deletion over addition.

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (Jahat Monorepo Target Layout)

```text
apps/
├── web/src/                  # Web frontend (Next.js 16 App Router, Tailwind v4, shadcn/ui)
│   ├── app/                  # Route groups: (admin), (agent), (auth), (blog), (dashboard), (default)
│   ├── components/           # UI widgets, LMS player, roadmap canvas
│   └── lib/                  # Web auth, utilities, api-contracts client
└── jahat_app/lib/            # Mobile client (Flutter / Clean Architecture / Riverpod)
    ├── config/               # Themes (3-mood system), routes
    ├── core/                 # Dio client, interceptors, error handling
    ├── data/                 # SQLite DAOs, local cache
    └── pages/ & widgets/     # Living world roadmap, player, pet sanctuary

server/
├── core-api/src/             # Authoritative REST API (Fastify 5 + Prisma DB master)
│   ├── modules/              # auth, courses, exams, gamification, media, sync
│   └── middleware/           # auth, rbac, service-auth
├── ai-service/src/           # AI orchestration & BullMQ workers (Fastify 5)
│   ├── queues/               # ai.tutor, ai.quiz, ai.exam, ai.embedding, ai.blog
│   └── services/             # LLMs, pgvector RAG
└── transcoder-worker/src/    # HLS encoding worker (FFmpeg + S3)

packages/
├── api-contracts/            # OpenAPI 3.0 spec & generated TypeScript client
└── shared-types/             # Domain models, enums, DTOs
```

**Structure Decision**: [Document the selected target directories and packages from above]

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| [e.g., New service] | [current need] | [why existing core-api / ai-service insufficient] |
| [e.g., New dependency] | [specific problem] | [why stdlib / existing packages insufficient] |
