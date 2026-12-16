# Specification: Roadmap Feature — Current State (As-Is)

**Spec ID**: `roadmap-0000`
**Created**: 2026-12-06
**Status**: Current State Audit (no requirements — descriptive only)
**Scope**: Educational roadmap ("Living World / نقشه راه") across all three surfaces:
`apps/jahat_app` (Flutter), `server/core-api` (Fastify + Prisma), `apps/web` (admin builder).
**Baseline commit**: `6530a01a`

---

## 1. Architecture Overview

The roadmap is a per-course, node-based learning graph. **One roadmap per course** (`Roadmap.courseId @unique`). Nodes are gated in a chain via a single-parent self-relation (`RoadmapNode.requiredNodeId`) — there is no general edge table.

```
┌────────────────────┐  HTTP /sync + cache   ┌──────────────────────────┐
│ Flutter app        │ ────────────────────▶ │ core-api (Fastify:3001?) │
│ apps/jahat_app     │ ◀──────────────────── │  /api/v1/courses/:id/    │
│ sqflite offline-   │   JSON envelopes      │    roadmap*              │
│ first, Riverpod    │                       │ Prisma (Postgres)        │
└────────────────────┘                       └──────────▲───────────────┘
                                                        │ ✗ NOT called
┌────────────────────┐                                  │
│ Admin panel (web)  │ ── Next BFF routes ──────────────┘ (BFF writes
│ apps/web/admin     │   /api/admin/courses/[id]/        Prisma directly —
│ RoadmapBuilder     │   roadmap/** (own Prisma)         duplicate logic!)
└────────────────────┘
```

⚠️ **Key structural fact**: the admin panel does NOT call core-api. It uses Next.js BFF routes with their own Prisma writes. Core-api has parallel equivalent admin routes. Two divergent save implementations exist.

---

## 2. Data Model (authoritative: `server/core-api/prisma/schema.prisma:1118–1218`)

### Enums
- `RoadmapNodeType`: `VIDEO_LESSON, READING_LESSON, MINI_EXAM, BOSS_BATTLE, FINAL_EXAM, CONSULTATION, TASK`
- `NodeUnlockType`: `PREVIOUS_COMPLETED, MIN_SCORE, STARS_COUNT, MANUAL_BY_ADMIN`

### Prisma models
| Model | Key fields | Notes |
|---|---|---|
| `Roadmap` | courseId @unique, title, description?, gradeId?, isPublished=false, canvasConfig Json? | one per course |
| `RoadmapNode` | roadmapId, chapterId?/lessonId?/examId? (SetNull), type, order, positionX/Y, xpReward=50, gemsReward=5, isRequired=true, unlockType, unlockScore?, requiredNodeId? (self-FK "NodeHierarchy", SetNull), config Json? | indexes `[roadmapId, order]`, `[requiredNodeId]` |
| `UserRoadmap` | @@unique([userId, roadmapId]), status **String** ("IN_PROGRESS"/"COMPLETED"), currentOrder | status not an enum |
| `UserNodeProgress` | @@unique([userRoadmapId, nodeId]), status **String** (LOCKED/AVAILABLE/IN_PROGRESS/COMPLETED/FAILED), score, stars 0–3, attempts, completedAt? | index `[userId, status]` |

### Flutter local mirror (sqflite, `lib/services/database/roadmap_dao.dart`)
| Table | Key | Purpose |
|---|---|---|
| `cached_roadmaps` | course_id PK | roadmap JSON cache |
| `node_progress` | **node_id PK** ⚠️ | per-node progress with `is_synced` flag |
| `roadmap_node_progress` | node_id PK | legacy table, dual-written for compat, never cleaned |
| `cached_roadmap_progress` | roadmap_id PK | aggregate progress cache |

Dart models: `RoadmapDetail`, `RoadmapNode` (7 types, 4 unlock types), `NodeProgressModel`, `UserRoadmapProgress` — mirror the API contract; unknown type → videoLesson, unknown unlock → previousCompleted.

### Type drift ⚠️
`packages/shared-types/src/index.ts:115–147` holds a **divergent parallel model** (`NodeType` with "READING"/"QUIZ", `NodeProgressStatus` with "MASTERED", `RoadmapEdge`, `posX/posY`) that matches nothing real. `packages/api-contracts/src/schema.ts` (from `docs/openapi.json`) is the correct contract, but types `config`/`canvasConfig` as `Record<string, never>`.

---

## 3. Core API — Endpoints & Logic (`server/core-api/src/modules/courses/courses.routes.ts`)

### Learner endpoints
| Method | Path | Auth | Behavior |
|---|---|---|---|
| GET | `/api/v1/courses/:courseId/roadmap` | Public | 404 `ROADMAP_NOT_FOUND` unless course is `course_default` (hardcoded 4-node fallback demo roadmap) |
| GET | `.../roadmap/progress` | Optional JWT (guest fallback) | runs `syncUserRoadmapProgress` for logged-in users |
| POST | `.../roadmap/nodes/:nodeId/complete` | `authenticate`; JSON schema `{score 0–100, stars 0–3}` | `completeRoadmapNodeForUser` |

### Admin endpoints (ADMIN/SUPER_WRITER + `courses.access`)
| Method | Path | Behavior |
|---|---|---|
| POST / PUT | `/:courseId/roadmap` | batch save via inline `handleSaveRoadmap` + `detectGraphCycles` (Kahn); 400 `CYCLIC_DEPENDENCY_DETECTED` |
| POST | `.../roadmap/auto-generate` | **linear only** — VIDEO_LESSON per lesson + BOSS_BATTLE per chapter; ignores contract's `strategy` field |
| POST | `.../roadmap/publish` | toggles `isPublished` |
| PUT / DELETE | `.../roadmap/nodes/:nodeId` | node CRUD — dead (no caller) |

### Business logic (`roadmap_builder.service.ts`)
- `detectGraphCycles(nodes, edges?)` — topological sort; over-broad (rejects nodes merely downstream of a cycle).
- `syncUserRoadmapProgress(userId, roadmapId)` — pass 1: node COMPLETED if lesson `progress ≥ 90` or exam `isPassed || score ≥ (unlockScore ?? 60)`; pass 2: unlock via requiredNodeId → else previous-in-order; stars ≥90→3, ≥75→2, else 1. **`unlockType` ignored.**
- `completeRoadmapNodeForUser` — upserts COMPLETED, increments attempts, re-syncs. **Trusts client score/stars; never checks unlock state or exam pass.** XP/gems never granted.
- `syncLessonToRoadmaps(userId, lessonIdOrNodeId, ...)` — called on lesson completion; completes matching nodes and re-syncs affected roadmaps.

---

## 4. Admin Panel — Visual Roadmap Builder (`apps/web`)

- Entry: per-course row action in `admin/courses/courses-table.tsx:254` → `admin/courses/[id]/roadmap/page.tsx` (auth + `courses.access`, loads course/roadmap server-side) → `RoadmapBuilderClient.tsx` (501 LOC orchestrator: state, save, publish, auto-generate, unsaved-changes guard).
- Components (`components/admin/roadmap/`): `RoadmapCanvas.tsx` (drag/pan/zoom persisted in `canvasConfig`), `RoadmapNodeCard.tsx` (per-type configs), `RoadmapNodeInspectorModal.tsx` (full node form incl. unlock type/score, prerequisite, XP/gems, links), `RoadmapSidebarPalette.tsx` (add-node, zigzag auto-layout, auto-generate), `RoadmapAutoGenerateModal.tsx`, `RoadmapValidationBadge.tsx` + `RoadmapConnectionLine.tsx` (client cycle/orphan warnings; save blocked on cycles).
- **BFF routes** (`app/api/admin/courses/[id]/roadmap/**`, zod via `lib/validations/roadmap.ts`, direct Prisma):
  - `POST` batch save — `$transaction`, 2-pass node sync, temp-ID (`temp-*`) resolution for prerequisites, delete removed nodes. **Preserves stable node IDs.**
  - `POST .../auto-generate` — Duolingo zigzag from chapters→lessons + per-chapter exam + FINAL_EXAM tail; wipes & recreates.
  - `PATCH .../publish` — 400 on publishing 0 nodes; auto-creates draft roadmap.
  - `GET` — re-fetchable source.

---

## 5. Flutter App (`apps/jahat_app`)

### UI (`lib/pages/roadmap/roadmap_page.dart` + widgets)
- Horizontal "Living World Arcade" canvas: node spacing 100px, sine-wave path, RTL-aware (node 0 on right), parallax terrain, 6 biomes (`valley, coast, desert, highland, ruins, citadel`) with 400ms cross-fade driven by active node's `chapterBiome`. RepaintBoundary perf isolation. **No pinch-zoom** (scroll only), auto-center on active node.
- Node buttons (`roadmap_node_button.dart`): per-type Rive v7 state machines (`play/reading/quiz/task/consultation/boss-battle/final-exam/locked/checked.riv`) with `isPressed/isHovered/isCurrent` inputs, PNG fallbacks, pure-Flutter 3D-circle fallback, pulse on current target, progress ring for partial video, stars, haptics, Semantics.
- Routing: videoLesson → `/player/{lessonId}`, bossBattle → `/exam/boss/{examId}`, exams → `/exam/{examId}`; reading/consultation/task → bottom sheet with "تکمیل و ادامه مسیر" (completes with stars=3, score=100 — **stub, no real content**). Locked nodes untappable with snackbar.
- Course/chapter dropdowns; shared `activeCourseIdProvider`; pet agent (`roadmap_pet_agent.dart`, 1035 LOC voice/text companion, context-aware).
- Fully Persian, RTL, light/dark + mood themes.

### State & offline (`lib/provider/roadmap_provider.dart`, `lib/services/sync/offline_sync_service.dart`)
- Cache-first: SQLite → API refresh → re-cache; API failure falls back to cache.
- `completeNode`: optimistic local update + unlock next-in-order → persist (`is_synced=false`) → POST → replace with server progress; failures only logged (rely on next `syncAll`).
- Sync flush: `/api/v1/sync/batch` pushes unsynced node progress, then `markNodeProgressSynced`.
- `prefetchCourseRoadmap` warms cache offline.

### Endpoints called by app
`GET .../roadmap`, `GET .../roadmap/progress`, `POST .../roadmap/nodes/:nodeId/complete`, `POST /api/v1/sync/batch`. Admin endpoints defined in `api_endpoints.dart` but never called from the app.

### Tests
`test/roadmap_phase1_test.dart`, `roadmap_button_rive_test.dart`, `terrain_render_test.dart`, 5 pet-agent widget tests, roadmap touchpoints in `offline_sync_phase7_test.dart`, `api_system_test.dart`, `living_world_system_test.dart`. **No tests for offline completion fallback or unlock logic.**

---

## 6. Gap Register (verified, file-evidenced)

### Critical
| # | Gap | Where |
|---|---|---|
| G1 | Two divergent save backends: Next BFF (stable IDs, transactional 2-pass) vs core-api `handleSaveRoadmap` (server cuids → client `requiredNodeId` references silently dangle; non-transactional create loop). Admin uses BFF; core-api routes are the documented API. | BFF route.ts vs `courses.routes.ts` |
| G2 | `unlockType` (MIN_SCORE/STARS_COUNT/MANUAL_BY_ADMIN), `unlockScore`, `requiredNodeId`-specific semantics modeled everywhere but **never enforced** — gating is purely "previous node in order" + score ≥ 60 default. | all layers |
| G3 | Client-trust hole: node completion accepts arbitrary score/stars without verifying exam pass or unlock state; rewards (xpReward/gemsReward) never granted. | `completeRoadmapNodeForUser` |
| G4 | `roadmap.isPublished` never checked on learner GET — unpublished roadmaps visible to students. | `courses.routes.ts` |
| G5 | `node_progress` sqflite table PK = `node_id` only → multi-account on one device corrupts sync marking. | `roadmap_dao.dart` |

### High
| # | Gap | Where |
|---|---|---|
| G6 | core-api batch save orphans/destroys `UserNodeProgress` on every save (route: orphaned by cuid mismatch; builder `saveCourseRoadmapGraph`: cascade delete — and it's dead code anyway). | core-api |
| G7 | `saveCourseRoadmapGraph` exists but unwired; duplicated by inline `handleSaveRoadmap`. | `roadmap_builder.service.ts` |
| G8 | shared-types roadmap model diverges from real contract (MASTERED, READING/QUIZ, RoadmapEdge, posX/posY). | `packages/shared-types` |
| G9 | Reading/consultation/task node types are completion stubs — no content, submission, or scoring. | Flutter bottom sheet |
| G10 | api-contracts client missing `completeNode`; auto-generate `strategy` (branching/adaptive) accepted but unimplemented; `config` typed `Record<string, never>`. | `packages/api-contracts` |
| G11 | BFF batch save ignores `isPublished` in payload; roadmap title has no editable input in builder header. | BFF + builder UI |

### Medium
| # | Gap |
|---|---|
| G12 | No retry queue/unsynced indicator for offline completions (single-shot optimistic + next-sync hope). |
| G13 | `attempts` only incremented via completeNode; FAILED status exists in models but has no UI/logic path. |
| G14 | XP/gems from nodes never surfaced anywhere despite gamification system existing. |
| G15 | Legacy `roadmap_node_progress` table dual-written forever, no migration-out. |
| G16 | Vertical canvas & BiomeStrip built/tested but not wired into RoadmapPage. |
| G17 | `_scrollToChapter` hardcodes spacing 160 vs actual 100 → chapter jumps land off-target. |
| G18 | `canvasConfig`/node `config` persisted but nothing reads them in Flutter (layout hardcoded). |
| G19 | Per-node PUT/DELETE endpoints (BFF + core-api) have no caller. |
| G20 | Full force-refresh after every lesson/exam return; no delta strategy. |
| G21 | `_defaultCourseId = 'course_default'` fallback can load a nonexistent course. |
| G22 | `course_default` hardcoded demo roadmap served from code. |
| G23 | No versioning/undo in builder (undo icon imported, unused). |
| G24 | Statuses stored as raw Strings, not Prisma enums; no IN_PROGRESS/FAILED transitions in sync logic. |
| G25 | No roadmap-level admin index page; empty-state copy is placeholder Persian text. |

### Added in review 2026-12-07
| # | Gap | Where |
|---|---|---|
| G26 | `roadmaps.service.ts` is a third roadmap implementation with no callers — only `test/modules/roadmap.test.ts` imports a constant from it. It returns `posX/posY`, uses a private status vocabulary (`COMPLETED`/`MASTERED`/`FAILED`), hard-codes a 75% pass threshold, writes a `Roadmap.id` into `UserNodeProgress.userRoadmapId`, and awards XP/gems to `petState` with no unlock check. It is the origin of the shared-types drift in G8. | `roadmaps.service.ts` |
| G27 | Publish default is inconsistent: schema default `isPublished=false`, but core-api publishes by default (batch-save create path `body.isPublished ?? true`; auto-generate hard-codes `isPublished: true`). Only the BFF creates drafts. core-api's `/publish` also accepts a zero-node roadmap, where the BFF rejects it with 400. | `courses.routes.ts` |
| G28 | Auto-generate deletes every node and recreates them on both backends, so every `UserNodeProgress` row for the course cascades away each time an admin regenerates — even with an ID-preserving batch save. core-api's version is also not transactional: `deleteMany` runs outside any transaction and is followed by a bare `create` loop, so a failure midway leaves a roadmap with no nodes. | `courses.routes.ts:935`, BFF `auto-generate/route.ts:192` |

---

## 7. Verification & Test Coverage Summary

- Flutter: models/providers/button/terrain/pet covered; offline fallback + unlock logic **not** covered.
- Web admin: **no tests** match roadmap components/routes.
- Core-api: `test/modules/kahn_cycle_detector.test.ts` (cycle detector) and `test/modules/roadmap.test.ts` (milestone threshold constant) exist, but are script-style checks and core-api has no `test` script, so nothing runs them. No route-level roadmap tests.

### Post-baseline changes (2026-12-07, uncommitted in the working tree)

- G1, G6, G7 addressed: `handleSaveRoadmap` now calls a transactional `saveCourseRoadmap` (2-pass, ID-preserving sync) in `roadmap_builder.service.ts`, with 16 cases in `test/modules/roadmap_save.test.ts`. Not yet exercised against a real database.
- core-api gained a `test` script (`tsx --test "test/modules/**/*.test.ts"`), so `pnpm test` now runs its suite (32 tests).
- G26–G27 remain open; tracked in `roadmap-0001` as A1b and A2.

### Completion update (`roadmap-0001-completion`, 2026-12-17)

- **Closed (G1–G28)**:
  - **G1, G6, G7, G28**: Unified transactional 2-pass `saveCourseRoadmap` (including auto-generate), real-Postgres integration test (`roadmap_save.integration.test.ts`), and strict enum validation.
  - **G2, G3, G14**: Server-verified `completeRoadmapNodeForUser` with `grantRewards` idempotency, `unlockType` evaluation (`PREVIOUS_COMPLETED`, `MIN_SCORE`, `STARS_COUNT`, `MANUAL_BY_ADMIN`), and admin `POST .../nodes/:nodeId/unlock`.
  - **G4, G27**: Publish gating on learner `GET` (`404 ROADMAP_NOT_FOUND`), draft-by-default creation, and `EMPTY_ROADMAP` 400 on zero-node publish.
  - **G5, G15**: Composite PK `(user_id, node_id)` in sqflite `node_progress` and legacy `roadmap_node_progress` table dropped via migration.
  - **G8, G10**: Deleted divergent `packages/shared-types` roadmap block; regenerated `packages/api-contracts` (`completeNode`, `unlockNode`, `linear` strategy, typed `CanvasConfig`).
  - **G9, G12, G13, G16, G17, G18, G20, G21, G22**: Real content sheets for READING/TASK/CONSULTATION, offline retry + unsynced badge, `FAILED` state + retry affordance, vertical canvas deleted, shared `RoadmapLayoutConstants`, `canvasConfig` zoom/pan applied, conditional progress refresh, `course_default` moved to seed.
  - **G11, G19, G23, G25**: Admin BFF proxied to `core-api`, per-node PUT/DELETE removed, title/description + undo stack in builder, `/admin/roadmaps` index page, localized empty state + Semantics labels.
  - **G24**: `UserRoadmapStatus` and `NodeProgressStatus` Prisma enums + migration.
  - **G26**: Deleted `roadmaps.service.ts` and `roadmap.test.ts`.
- **Operational audits still open (require production DB access)**: T010 (`research.md` R3 transaction timing), T016 (`research.md` R7 unpublished-with-progress count), T017 (`research.md` R8 distinct status values).
