# Implementation Plan: Jahat Educational Platform Core Architecture & Learning Experience

**Branch**: `001-jahat-platform` | **Date**: 2026-09-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-jahat-platform/spec.md`

## Summary

Implement the core architectural services and learning experience for Jahat:
1. **LMS Lesson Experience**: Distraction-free two-column layout (`apps/web/src/app/(dashboard)/dashboard/learn`), HLS video player with LTR seekbar exception, synchronized transcripts, timestamped notes, and 10-second auto-advance.
2. **Living World Roadmap & Gamification**: Vertical stepping stone curriculum graph on mobile (`apps/jahat_app`) with offline SQLite caching, mascot companion state, and boss battle arena milestones.
3. **Curriculum & Exam Administration**: Visual graph editor with cycle detection (`server/core-api` & `apps/web/src/app/(admin)`), itemized paper grading studio, and RBAC permission enforcement.
4. **AI Tutoring & Artifacts**: SSE streaming assistant with side-by-side interactive math/code visualizer powered by `server/ai-service`.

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

- [x] **Gate 1 (Modular Boundaries)**: Target code strictly belongs to proper services (`apps/web`, `apps/jahat_app`, `server/core-api`, `server/ai-service`). No direct database access from client applications.
- [x] **Gate 2 (Shared Contracts & Zero-Mock)**: Endpoints declared in `packages/api-contracts` and domain models in `packages/shared-types`. All UI views implement Loading, Empty, Error, and Offline states.
- [x] **Gate 3 (RTL & Persian-First)**: Native RTL layout, IRANSans typography, CSS logical properties. Video seekbar and KaTeX formulas remain strictly LTR.
- [x] **Gate 4 (Security & RBAC)**: Administrative routes verified by explicit permission guards (`hasPerm`), media operations scoped to user directory (`${userId}/*`), Redis socket error handlers attached.
- [x] **Gate 5 (YAGNI & Simplicity)**: Minimum viable abstractions. Stdlib and native platform primitives before external dependencies.

## Project Structure

### Documentation (this feature)

```text
specs/001-jahat-platform/
├── plan.md              # Master technical implementation plan
├── research.md          # Phase 0 technology & architecture research
├── data-model.md        # Phase 1 entity schema & lifecycle specifications
├── quickstart.md        # Phase 1 verification & execution walkthrough
├── contracts/           # Phase 1 API contracts & endpoint specifications
│   └── api-endpoints.md
├── checklists/          # Requirements & quality validation checklists
│   └── requirements.md
└── tasks.md             # Phase 2 task execution breakdown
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

**Structure Decision**: Monorepo with Turborepo and pnpm workspaces. `server/core-api` serves as master backend; `apps/web` and `apps/jahat_app` act as clean API clients using `@jahat/api-contracts`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| *None* | N/A | Fully adheres to standard 5-service architecture and existing workspace boundaries |
