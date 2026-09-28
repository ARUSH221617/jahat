---
description: "Dependency-ordered implementation tasks for Jahat Educational Platform"
---

# Tasks: Jahat Educational Platform Core Architecture & Learning Experience

**Input**: Design documents from `/specs/001-jahat-platform/` (`plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api-endpoints.md`, `quickstart.md`)  
**Feature Branch**: `001-jahat-platform`  
**Constitution**: Enforced (Modular boundaries, Zero-Mock 4 states, Persian RTL, user-scoped media, YAGNI)

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Parallelizable (different files, no blocking dependency)
- **[Story]**: Associated user story (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Explicit target file paths specified for each task

---

## Phase 1: Setup & Shared Contracts

**Purpose**: Establish data transfer contracts, DTOs, and typed client SDKs across the monorepo

- [x] T001 [P] Declare domain interfaces for Course, Lesson, RoadmapNode, Exam, Pet, and Order in `packages/shared-types/src/index.ts`
- [x] T002 Update OpenAPI 3.0 schema definitions in `packages/api-contracts/openapi.json` matching `contracts/api-endpoints.md`
- [x] T003 Rebuild typed CoreApiClient: `pnpm --filter @jahat/api-contracts build:contracts`

---

## Phase 2: Foundational (Infrastructure & Data Layer)

**Purpose**: Core database models, migrations, authentication guards, and socket resilience

**⚠️ CRITICAL**: Must be completed before user story implementation begins

- [x] T004 Define Prisma models for `Course`, `Chapter`, `Lesson`, `VideoAsset`, `RoadmapNode`, `RoadmapEdge`, `RoadmapProgress`, `PetState`, `Order`, `Enrollment` in `server/core-api/prisma/schema.prisma`
- [x] T005 Run migration and generate Prisma client: `pnpm db:migrate`
- [x] T006 [P] Implement JWT authentication and role guards in `server/core-api/src/middleware/auth.ts`
- [x] T007 [P] Configure Redis connection with `.on("error", ...)` socket handlers and BullMQ queues in `server/core-api/src/lib/redis.ts`
- [x] T008 [P] Configure BullMQ `video.transcode` processor in `server/transcoder-worker/src/index.ts`
- [x] T009 [P] Setup mobile SQLite DAOs (`UserProgressDao`, `CourseCacheDao`, `SyncQueueDao`) in `apps/jahat_app/lib/data/daos/`

**Checkpoint**: Core infrastructure, DB tables, and shared client contracts ready

---

## Phase 3: User Story 1 - Distraction-Free Lesson Streaming & Progress Tracking (Priority: P1) 🎯 MVP

**Goal**: Deliver authenticated video lesson streaming with position resume, 10s auto-advance countdown, split syllabus notes, and progress persistence

**Independent Test**: Log in as enrolled student, stream lesson video, pause and reload to confirm position resume ($\pm 1$s), let video finish to verify 10-second countdown prompt, and click complete to see course progress percentage increment

### Tests for User Story 1
- [x] T010 [P] [US1] Unit test for lesson streaming and progress ping logic in `server/core-api/test/modules/lessons.test.ts`
- [x] T011 [P] [US1] Widget test for video player with LTR seekbar isolation in `apps/jahat_app/test/widgets/lesson_player_test.dart`

### Implementation for User Story 1
- [x] T012 [P] [US1] Implement lesson stream resolver and progress ping handler in `server/core-api/src/modules/lessons/lessons.service.ts`
- [x] T013 [US1] Expose `GET /lessons/:id/stream` and `POST /progress/ping` in `server/core-api/src/modules/lessons/lessons.routes.ts`
- [x] T014 [P] [US1] Implement order checkout and Zarinpal payment verification in `server/core-api/src/modules/orders/orders.service.ts`
- [x] T015 [US1] Expose `POST /orders/checkout` and `POST /orders/verify` in `server/core-api/src/modules/orders/orders.routes.ts`
- [x] T016 [P] [US1] [Web] Build checkout & payment verification callback page in `apps/web/src/app/(default)/payment/verify/page.tsx`
- [x] T017 [P] [US1] [Web] Build distraction-free two-column layout (340px syllabus sidebar + 16:9 player) in `apps/web/src/app/(learn)/dashboard/learn/[slug]/LearnDashboardClient.tsx`
- [x] T018 [US1] [Web] Implement 10-second auto-advance countdown overlay with explicit cancel button in `apps/web/src/components/learn/AutoAdvanceOverlay.tsx`
- [x] T019 [P] [US1] [Web] Build timestamped notes panel linked to video playback in `apps/web/src/components/learn/TimestampedNotes.tsx`
- [x] T020 [P] [US1] [Mobile] Build Riverpod `LessonPlayerNotifier` with offline cache fallback in `apps/jahat_app/lib/providers/lesson_player_provider.dart`
- [x] T021 [US1] [Mobile] Implement mobile lesson screen with pinned top player, modal syllabus bottom sheet, and thumb-zone sticky action bar in `apps/jahat_app/lib/pages/learn/lesson_view_page.dart`

**Checkpoint**: User Story 1 fully functional and testable end-to-end as MVP

---

## Phase 4: User Story 2 - Conceptual Learning Roadmap & Gamified Progression (Priority: P2)

**Goal**: Provide interactive Duolingo-style vertical roadmap on mobile with milestone unlocks, mascot companion reactions, and boss battle arena

**Independent Test**: Open course roadmap on mobile, observe locked/unlocked node states, complete prerequisite quiz, verify node unlocks with gold stars, defeat Boss Battle node (`MATH_GOLEM`), and verify pet companion level-up

### Tests for User Story 2
- [x] T022 [P] [US2] Unit test for roadmap progress calculation and milestone evaluation (>=75% pass threshold) in `server/core-api/test/modules/roadmap.test.ts`
- [x] T023 [P] [US2] Widget test for 3 mood themes (`study`, `arena`, `world`) in `apps/jahat_app/test/theme/mood_theme_test.dart`

### Implementation for User Story 2
- [x] T024 [P] [US2] Implement roadmap retrieval and node unlock service in `server/core-api/src/modules/roadmaps/roadmaps.service.ts`
- [x] T025 [US2] Expose `GET /courses/:id/roadmap` and `POST /gamification/boss/battle` in `server/core-api/src/modules/gamification/gamification.routes.ts`
- [x] T026 [P] [US2] [Mobile] Implement vertical zigzag stepping stones canvas in `apps/jahat_app/lib/widgets/roadmap/vertical_roadmap_canvas.dart`
- [x] T027 [P] [US2] [Mobile] Dock mascot companion widget reacting to real student progress in `apps/jahat_app/lib/widgets/gamification/companion_mascot.dart`
- [x] T028 [US2] [Mobile] Build Boss Battle Arena screen with dark arena mood theme, damage hexes, and timer in `apps/jahat_app/lib/pages/gamification/boss_battle_arena_page.dart`
- [x] T029 [US2] [Mobile] Implement background offline-first delta sync queue worker pushing to `POST /api/v1/sync/batch` in `apps/jahat_app/lib/core/sync/sync_worker.dart`

**Checkpoint**: User Stories 1 and 2 work independently with full gamified loop

---

## Phase 5: User Story 3 - Visual Roadmap Builder & Course Administration (Priority: P3)

**Goal**: Deliver administrative drag-and-drop roadmap builder with Kahn's cycle prevention and exam grading studio

**Independent Test**: Log in as admin, create nodes on roadmap canvas, connect dependencies, attempt circular loop to verify cycle rejection, publish curriculum graph, and grade handwritten exam upload

### Tests for User Story 3
- [x] T030 [P] [US3] Unit test for Kahn's topological sort cycle detection in `server/core-api/test/modules/kahn_cycle_detector.test.ts`

### Implementation for User Story 3
- [x] T031 [P] [US3] Implement Kahn DAG cycle detection and atomic graph updates in `server/core-api/src/modules/roadmaps/roadmap_builder.service.ts`
- [x] T032 [US3] Expose `PUT /courses/:id/roadmap` and `POST /exams/:id/grade` in `server/core-api/src/modules/admin/admin.routes.ts`
- [x] T033 [P] [US3] [Web] Build visual roadmap graph builder canvas with One UI 6.x squircles in `apps/web/src/components/admin/roadmap/VisualRoadmapBuilder.tsx`
- [x] T034 [US3] [Web] Wire roadmap editor route at `apps/web/src/app/(admin)/admin/courses/[id]/roadmap/page.tsx`
- [x] T035 [P] [US3] [Web] Build handwritten paper grading studio (zoom, pan, 90-degree rotate) in `apps/web/src/components/admin/exam/PaperGradingStudio.tsx`
- [x] T036 [US3] [Web] Enforce user-scoped media isolation (`${userId}/*`) and `MediaAction` approval gate in `server/core-api/src/modules/media/media.service.ts`

**Checkpoint**: Curriculum management, graph cycle safety, and grading studio operational

---

## Phase 6: User Story 4 - Real-Time AI Tutor & Interactive Artifact Workspace (Priority: P4)

**Goal**: Stream contextual math explanations over SSE with side-by-side interactive code and formula artifact viewer

**Independent Test**: Query AI tutor during lesson, receive streamed Persian tokens, verify KaTeX formulas render without RTL distortion, and view interactive math widget artifact in side pane

### Implementation for User Story 4
- [x] T037 [P] [US4] Setup Fastify SSE endpoint `POST /ai/v1/chat/stream` in `server/ai-service/src/routes/chat.routes.ts`
- [x] T038 [US4] Connect RAG pipeline using `pgvector` similarity queries in `server/ai-service/src/services/rag.service.ts`
- [x] T039 [P] [US4] [Web] Implement split-pane chat interface in `apps/web/src/components/agent/chat.tsx`
- [x] T040 [US4] [Web] Implement interactive artifact visualizer (KaTeX math blocks, code sandbox) in `apps/web/src/components/agent/artifact.tsx`

**Checkpoint**: AI tutor streaming and artifact workspace verified

---

## Phase 7: Polish, Quality Gates & Zero-Mock Verification

**Purpose**: Monorepo verification, accessibility audits, and Zero-Mock compliance

- [x] T041 [P] Audit WCAG 2.2 AA accessibility, minimum 48x48px mobile touch targets, and 4.5:1 color contrast across web and mobile
- [x] T042 [P] Verify strict LTR seekbar and KaTeX isolation on all Persian RTL pages
- [x] T043 [P] Verify all mobile screens implement 4 states (Loading shimmer, Empty illustration, Error retry, Offline badge)
- [x] T044 Execute full monorepo test suites: `turbo run test` and `turbo run check`
- [x] T045 Validate all quickstart verification scenarios in `specs/001-jahat-platform/quickstart.md`

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    Phase1[Phase 1: Setup & Contracts] --> Phase2[Phase 2: Foundational Data Layer]
    Phase2 --> Phase3[Phase 3: US1 - Lesson Streaming MVP]
    Phase3 --> Phase4[Phase 4: US2 - Living World Roadmap]
    Phase2 --> Phase5[Phase 5: US3 - Admin Roadmap Builder]
    Phase2 --> Phase6[Phase 6: US4 - AI Tutor SSE]
    Phase3 & Phase4 & Phase5 & Phase6 --> Phase7[Phase 7: Polish & Zero-Mock QA]
```

### Parallel Execution Windows
- **Setup & Foundational**: T001, T002, T006, T007, T008, T009 can execute in parallel.
- **User Story 1 (MVP)**:
  - Backend & Orders: T012, T013, T014, T015
  - Web UI: T016, T017, T018, T019
  - Mobile: T020, T021
- **Post-MVP**: User Stories 2, 3, and 4 can proceed concurrently across mobile, admin, and AI service teams.

### MVP Scope Recommendation
Ship **Phase 1, Phase 2, and Phase 3 (US1)** first. Delivers complete, authenticated HLS lesson consumption, resume tracking, order checkout, and progress calculation with zero blockers.
