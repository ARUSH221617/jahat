---
description: "Task list for feature roadmap-0001-completion"
---

# Tasks: Roadmap Feature — Completion (`roadmap-0001`)

**Input**: Design documents from `/specs/roadmap-0001-completion/`

**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/)

**Tests**: `node:test` via `tsx` (`server/core-api`), Jest (`apps/web`), `flutter test` (`apps/jahat_app`). This spec explicitly requests tests (spec item D11, C5, and the A1 regression rule), so test tasks are included and come **before** the implementation they cover.

**Organization**: Phases follow the spec's phasing (P1–P5). There are no per-user-story labels: this is a completion spec over one feature, so tasks are tagged with the spec workstream item they close (`A1`…`WS-E`) instead of `[US#]`.

## Format: `- [ ] [TaskID] [P?] [Item] Description with file path`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Item]**: the spec workstream item the task closes (A1, A2, B1, …)

## Path Conventions

- **Core API**: `server/core-api/src/modules/`, tests in `server/core-api/test/modules/`
- **Contracts**: `docs/openapi.json` (source) → `packages/api-contracts/`
- **Web admin**: `apps/web/src/`
- **Flutter app**: `apps/jahat_app/lib/`, tests in `apps/jahat_app/test/`

---

## Status at creation (2026-12-07)

- **A1 core is already implemented in the working tree, uncommitted**: `saveCourseRoadmap` in `roadmap_builder.service.ts`, called from `handleSaveRoadmap`, with `test/modules/roadmap_save.test.ts` (16 cases, green).
- **Core-api has a `test` script** (`tsx --test "test/modules/**/*.test.ts"`); `pnpm --filter @jahat/core-api test` runs 32 tests, green.
- Both are uncommitted. Nothing below is checked off until it is on a branch.

---

## Phase 1: Setup

**Purpose**: Get the in-flight work onto a branch and make the test suite visible to tooling.

- [X] T001 Create the feature branch `roadmap-0001-completion` from `main` (uncommitted changes carry over): `git switch -c roadmap-0001-completion`
- [X] T002 Run `pnpm --filter @jahat/core-api test` and `pnpm --filter @jahat/core-api exec tsc --noEmit`; both must be green before anything else is changed
- [X] T003 Commit the A1 implementation and the `test` script (`fix(core-api): preserve roadmap node ids and learner progress on batch save`) — committed in `b28c1fd4` / PR #29

**Checkpoint**: Working tree is clean; core-api tests run from `pnpm test`.

---

## Phase 2: Foundational — Integrity (spec P1)

**Purpose**: Save never loses progress; publish state and the contract mean one thing. **No later phase starts until this phase is deployed.**

**⚠️ Two audits gate the deployment of this phase, not its implementation** (T012, T016).

### Tests first

- [X] T004 [P] [A1] Add a real-database test in `server/core-api/test/modules/roadmap_save.integration.test.ts`: seed a course, roadmap and `UserNodeProgress` rows; call `saveCourseRoadmap` through a real `prisma.$transaction` twice with an unchanged payload; assert node ids and every progress row survive; assert a removed node's progress cascades and a survivor's does not. Skip (not fail) when `DATABASE_URL` is unreachable, and never point it at anything but a local database
- [X] T005 [P] [A1] Add cases to `server/core-api/test/modules/roadmap_save.test.ts` for auto-generate: regenerating keeps the ids of nodes matched by `lessonId`
- [X] T006 [P] [A2] Add route tests in `server/core-api/test/modules/roadmap_publish.test.ts` (Fastify `inject`, prisma stubbed): unpublished → 404 `ROADMAP_NOT_FOUND` for anonymous and for a USER; 200 for ADMIN; published → 200 for all; `POST /publish` with `isPublished: true` and zero nodes → 400 `EMPTY_ROADMAP`
- [X] T007 [P] [A4] Add cases in `server/core-api/test/modules/roadmap_completion.test.ts`: completion of a LOCKED node → 409 `NODE_LOCKED` and no reward; exam node without a passing submission → 409 `NODE_NOT_PASSED`; second call for a completed node returns `rewards: { xp: 0, gems: 0 }`
- [X] T008 [P] [A5] Add cases in `server/core-api/test/modules/roadmap_unlock.test.ts` for each `unlockType` in the table of `data-model.md` §3.4, including the "no `requiredNodeId` → previous in `order`" fallback

### A1 — finish the save

- [X] T009 [A1] Add the integration test from T004 to the suite and run it against local Postgres (`pnpm infra:up`)
- [ ] T010 [A1] Measure the batch save with the largest real roadmap against a remote database. If it approaches 5 s, pass an explicit `timeout` to `prisma.$transaction` in `server/core-api/src/modules/courses/courses.routes.ts` (`handleSaveRoadmap`); batch pass 1 / pass 2 only if that is not enough. Record the measured duration in [research.md](./research.md) R3 — **open: needs production access; recorded as unmeasured in R3**
- [X] T011 [A1] Make auto-generate preserve progress: in `server/core-api/src/modules/courses/courses.routes.ts` replace `deleteMany` + the bare `create` loop with building the node list, matching each generated lesson node to an existing node by `lessonId` (keeping its `id`), and calling `saveCourseRoadmap` inside one `prisma.$transaction`. Satisfies T005. (Closes G28)
- [X] T012 [A1] **Decision needed from the A1 author**: reject an unknown `type` / `unlockType` with 400 `INVALID_ROADMAP_PAYLOAD` instead of coercing (research R4). — **Done per the spec's standing instruction to apply the recommended option (R4): unknown values are rejected; `toEnum` changed and the unit case inverted. The A1 author can still override.**

### A1b — delete the dead implementation

- [X] T013 [P] [A1b] Delete `server/core-api/src/modules/roadmaps/roadmaps.service.ts` and `server/core-api/test/modules/roadmap.test.ts`; confirm nothing else imports them (`git grep "roadmaps\.service"`) and that `pnpm --filter @jahat/core-api exec tsc --noEmit` is clean. (Closes G26)

### A2 — publish gating

- [X] T014 [A2] In `server/core-api/src/modules/courses/courses.routes.ts`: make the learner `GET /:courseId/roadmap` and `GET /:courseId/roadmap/progress` return 404 `ROADMAP_NOT_FOUND` when `isPublished` is false and the caller is not ADMIN/SUPER_WRITER; remove the hard-coded `course_default` demo roadmap from the `GET` handler (moved to the seed in T050). Satisfies T006
- [X] T015 [A2] One publish default and one publish rule: in `server/core-api/src/modules/roadmaps/roadmap_builder.service.ts` create roadmaps with `isPublished: false` (drop `?? true`); in `server/core-api/src/modules/courses/courses.routes.ts` stop hard-coding `isPublished: true` in auto-generate and make `POST /:courseId/roadmap/publish` return 400 `EMPTY_ROADMAP` when publishing a roadmap with zero nodes. Satisfies T006
- [ ] T016 [A2] **Pre-deploy audit (no code)**: on production, count roadmaps with `isPublished = false` that have `UserRoadmap` or `UserNodeProgress` rows. Record the result and the per-roadmap decision (publish, or accept hiding) in [research.md](./research.md) R7 — **open: query recorded in R7; needs production access**

### A3 — status enums

- [ ] T017 [A3] **Pre-migration audit (no code)**: select the distinct `status` values in `UserRoadmap` and `UserNodeProgress` on production; record them in [research.md](./research.md) R8 with the mapping for any value outside `IN_PROGRESS | COMPLETED` / `LOCKED | AVAILABLE | IN_PROGRESS | COMPLETED | FAILED` — **open: the migration maps strays defensively (R8), but the production audit still has to be recorded**
- [X] T018 [A3] In `server/core-api/prisma/schema.prisma` add `enum UserRoadmapStatus { IN_PROGRESS COMPLETED }` and `enum NodeProgressStatus { LOCKED AVAILABLE IN_PROGRESS COMPLETED FAILED }`; change `UserRoadmap.status` to `UserRoadmapStatus @default(IN_PROGRESS)` and `UserNodeProgress.status` to `NodeProgressStatus @default(LOCKED)`
- [X] T019 [A3] Write the migration so that stray values are mapped before the column type changes (values per T017); run `pnpm db:migrate` and `pnpm db:generate`
- [X] T020 [A3] Update every read and write of the two status columns in `server/core-api/src/modules/roadmaps/roadmap_builder.service.ts` and `server/core-api/src/modules/courses/courses.routes.ts` to the generated enum; `pnpm --filter @jahat/core-api exec tsc --noEmit` is clean

### Contract

- [X] T021 [B1] In `docs/openapi.json` add `POST /api/v1/courses/{courseId}/roadmap/nodes/{nodeId}/complete` and the `CompleteRoadmapNodeResponse` schema (`{ userRoadmap, progress, rewards: { xp, gems } }`) per [contracts/roadmap-api.md](./contracts/roadmap-api.md)
- [X] T022 [B5] In `docs/openapi.json` remove the `isPublished` property from `RoadmapBatchUpsertRequest`, and remove the `PUT` and `DELETE …/roadmap/nodes/{nodeId}` paths
- [X] T023 [B4] In `docs/openapi.json` reduce `RoadmapAutoGenerateRequest.strategy` to the single enum value `linear`
- [X] T024 [B1] In `server/core-api/src/modules/courses/courses.routes.ts` reject `isPublished` in the batch-save body with 400 `INVALID_ROADMAP_PAYLOAD`, and stop passing it to `saveCourseRoadmap` in `server/core-api/src/modules/roadmaps/roadmap_builder.service.ts`
- [X] T025 [B1][B3][B4][B5] Regenerate: `pnpm --filter @jahat/api-contracts build:contracts`. Confirm in `packages/api-contracts/src/schema.ts` that `config` and `canvasConfig` are plain objects (not `Record<string, never>`) and that `strategy` is `linear` only
- [X] T026 [B1] In `packages/api-contracts/src/index.ts` add `roadmap.completeNode(courseId, nodeId, data?)` returning `CompleteRoadmapNodeResponse`; remove `roadmap.updateNode` and `roadmap.deleteNode`
- [X] T027 [P] [B2] Delete the roadmap block (`NodeType`, `NodeProgressStatus`, `RoadmapNode`, `RoadmapEdge`, `RoadmapGraph`, `RoadmapProgress`) from `packages/shared-types/src/index.ts`; `pnpm --filter @jahat/shared-types build` is clean

### Phase 2 wrap-up

- [X] T028 Run `pnpm --filter @jahat/core-api test`, `pnpm --filter @jahat/core-api exec tsc --noEmit`, `pnpm --filter @jahat/api-contracts build`, `pnpm --filter @jahat/shared-types build`; all green
- [X] T029 Check `docs/architecture.md` — done: roadmap is mentioned only generically (lines 63, 125, 147); neither the removed per-node endpoints nor the `course_default` demo are described, so no change.

**Checkpoint**: Acceptance scenarios 1, 2 (server side), 7, 8 hold. Nothing in this phase is deployed before T016 and T017 are recorded.

---

## Phase 3: Semantics (spec P2)

**Goal**: Unlock rules and completion are enforced by the server.

**Independent test**: A learner scoring below a `MIN_SCORE` threshold sees the next node stay LOCKED; a client posting `score: 100` for a locked node gets 409 and no reward; completing a node once grants its rewards exactly once.

### Tests first

- [X] T030 [P] [D11] Add `apps/jahat_app/test/roadmap_unlock_test.dart`: unlock evaluation for each `NodeUnlockType` using the provider's local logic
- [X] T031 [P] [D11] Add `apps/jahat_app/test/roadmap_dao_migration_test.dart`: an existing `node_progress` table keyed by `node_id` migrates to `(user_id, node_id)` and keeps the active user's rows
- [X] T032 [P] [D11] Add `apps/jahat_app/test/roadmap_failed_state_test.dart`: a node whose exam attempt ends below the threshold renders the FAILED state and offers retry

### Implementation

- [X] T033 [A4] In `server/core-api/src/modules/roadmaps/roadmap_builder.service.ts` make `completeRoadmapNodeForUser` verify the node is AVAILABLE or IN_PROGRESS (else 409 `NODE_LOCKED`), require a passed `ExamSubmission` (or `unlockScore`) for exam nodes (else 409 `NODE_NOT_PASSED`), derive `score`/`stars` server-side, and return `rewards`. Satisfies T007
- [X] T034 [A4] Export the existing `grantRewards` from `server/core-api/src/modules/gamification/achievement.service.ts` and call it from `completeRoadmapNodeForUser` only on the transition into `COMPLETED`. Do not add a second XP/gem implementation
- [X] T035 [A5] In `server/core-api/src/modules/roadmaps/roadmap_builder.service.ts` implement `unlockType` evaluation in `syncUserRoadmapProgress` per [data-model.md](./data-model.md) §3.4 (`PREVIOUS_COMPLETED`, `MIN_SCORE`, `STARS_COUNT`, `MANUAL_BY_ADMIN`), using `requiredNodeId` as the gate with the previous-in-`order` fallback. Satisfies T008
- [X] T036 [A5] Add `POST /:courseId/roadmap/nodes/:nodeId/unlock` in `server/core-api/src/modules/courses/courses.routes.ts` (ADMIN/SUPER_WRITER + `courses.access`; body `{ userId }`; 400 `NODE_NOT_MANUALLY_UNLOCKABLE` when the node's `unlockType` is not `MANUAL_BY_ADMIN`); add it to `docs/openapi.json` and regenerate (`pnpm --filter @jahat/api-contracts build:contracts`)
- [X] T037 [D1] In `apps/jahat_app/lib/services/database/migrations.dart` and `apps/jahat_app/lib/services/database/roadmap_dao.dart`: migrate `node_progress` to primary key `(user_id, node_id)`, key `markNodeProgressSynced` by both columns, and drop the legacy `roadmap_node_progress` table. Satisfies T031
- [X] T038 [D4] In `apps/jahat_app/lib/provider/roadmap_provider.dart` increment `attempts` when an exam/lesson attempt starts and keep local state `FAILED` when an attempt ends below the threshold; in `apps/jahat_app/lib/pages/roadmap/widgets/roadmap_node_button.dart` render the FAILED state with a retry affordance. Satisfies T032
- [X] T039 [B3] Only if T047 (honour `canvasConfig`) needs it: declare a typed `CanvasConfig` (`panX`, `panY`, `zoom`, `theme`) in `docs/openapi.json` and regenerate

**Checkpoint**: Acceptance scenarios 3, 4, 5.

---

## Phase 4: Content & UX (spec P3)

**Goal**: Every node type has real content; the builder is usable; `apps/web` stops writing the database.

**Independent test**: In the admin panel: edit the roadmap title, add/move/delete a node and undo it, save, publish; a learner then sees it. Reading, task and consultation nodes open real content instead of a one-tap completion sheet.

- [X] T040 [C1] Rewrite the handlers in `apps/web/src/app/api/admin/courses/[id]/roadmap/route.ts`, `.../roadmap/publish/route.ts` and `.../roadmap/auto-generate/route.ts` to authorize in the BFF (`hasPerm(role, "courses.access")`) and forward to core-api via `CoreApiClient`, per [contracts/roadmap-bff.md](./contracts/roadmap-bff.md). Resolve identity forwarding (option 1 there first) by reading `authenticate` in `server/core-api/src/middleware/auth.ts`. Keep the 401/403/400 responses listed in the contract
- [X] T041 [C3] Delete `apps/web/src/app/api/admin/courses/[id]/roadmap/nodes/[nodeId]/route.ts` and the per-node `PUT`/`DELETE` handlers in `server/core-api/src/modules/courses/courses.routes.ts`; remove the per-node client calls in `apps/web/src/app/(admin)/admin/courses/[id]/roadmap/RoadmapBuilderClient.tsx` if any
- [X] T042 [C2] In `apps/web/src/app/(admin)/admin/courses/[id]/roadmap/RoadmapBuilderClient.tsx` add title and description inputs to the builder header and wire the undo icon to a client-side history stack (undo last node add / move / delete)
- [X] T043 [C4] Add `apps/web/src/app/(admin)/admin/roadmaps/page.tsx` (read-only list of roadmaps with publish status; Loading shimmer, Empty, Error with retry); register the page and its `/api/admin/roadmaps` route in `apps/web/src/proxy.ts` with `hasPerm(...)`; add the list endpoint to core-api and `docs/openapi.json`
- [X] T044 [C6] In `apps/web/src/components/admin/roadmap/RoadmapNodeInspectorModal.tsx` add editing of node `config` extras (consultation duration, task checklist)
- [X] T045 [D2] In `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart` replace the one-tap completion sheet with real content per type: reading → Markdown viewer of the lesson text; task → submission form (text/photo) with an admin-reviewable status; consultation → booking link flow. Completion is scored, never hard-coded `stars=3`
- [X] T046 [D5] In `apps/jahat_app/lib/provider/roadmap_provider.dart` and `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart` show an XP/gems toast from the server's `rewards` on completion and refresh the gamification header
- [X] T047 [D7][D8] Create `apps/jahat_app/lib/pages/roadmap/roadmap_layout_constants.dart` holding node spacing and positions; use it in `_scrollToChapter` and the canvas in `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart`; apply `canvasConfig` zoom/pan defaults and read node `config` extras

**Checkpoint**: Acceptance scenario 7 holds end-to-end through the admin panel; `apps/web` no longer writes roadmap tables.

---

## Phase 5: Convergence (spec P4)

**Goal**: Remove the remaining placeholders; make offline sync robust.

- [X] T048 [D3] In `apps/jahat_app/lib/services/sync/offline_sync_service.dart` add retry with backoff for unsynced node progress; in `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart` and the profile/sync status show an unsynced badge when rows with `is_synced = false` exist
- [X] T049 [D9] In `apps/jahat_app/lib/provider/roadmap_provider.dart` replace the full force-refresh on return from a lesson/exam with a conditional refresh (re-request progress only); keep the full refresh for an explicit pull
- [X] T050 [D10] In `apps/jahat_app/lib/provider/roadmap_provider.dart` remove the `_defaultCourseId = 'course_default'` fallback and show the empty state with a course picker; `server/core-api/prisma/seed.ts` already seeds roadmaps — make sure it seeds the demo roadmap for `course_default` (or delete that course if it is not a real course), since the route no longer serves one
- [X] T051 [D11] Add `apps/jahat_app/test/roadmap_offline_completion_test.dart`: completing a node while offline persists `is_synced = false` and syncs once connectivity returns

---

## Phase 6: Polish & cross-cutting (spec P5)

- [X] T052 [C5] Add Jest tests in `apps/web/tests/api/roadmap.test.ts` for the proxied routes (401, 403, cycle → 400, empty publish → 400) and `apps/web/tests/components/roadmap-builder.test.tsx` for save and publish
- [X] T053 [C5] Add one Playwright journey in `apps/web/tests/e2e/roadmap.spec.ts`: build → save → publish → learner-visible
- [X] T054 [D6] Delete `apps/jahat_app/lib/widgets/roadmap/vertical_roadmap_canvas.dart` and `apps/jahat_app/lib/widgets/roadmap/biome_strip.dart` (and `biome_tile.dart` if nothing else uses it); remove the tests that cover them from `apps/jahat_app/test/roadmap_phase1_test.dart` without touching its other cases
- [X] T055 [WS-E] Localize the roadmap empty-state copy in `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart`; verify Semantics labels for every node state (LOCKED, AVAILABLE, IN_PROGRESS, COMPLETED, FAILED)
- [X] T056 Run `pnpm test` (all packages) and `flutter test` in `apps/jahat_app`; all green
- [X] T057 Mark the closed gaps in `specs/roadmap-0000-current-state/spec.md` and update `docs/openapi.json` readers (`docs/architecture.md`) if endpoints changed

**Checkpoint**: Acceptance scenarios 1–8 hold.

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    T003["T001–T003 branch + commit A1"] --> P2A["T004–T008 tests first"]
    P2A --> T011["T011 auto-generate via saveCourseRoadmap"]
    P2A --> T014["T014–T015 publish gating"]
    P2A --> T018["T018–T020 status enums"]
    P2A --> T021["T021–T026 contract"]
    T013["T013 delete roadmaps.service.ts"] --> T018
    T011 --> T028["T028–T029 wrap-up"]
    T014 --> T028
    T018 --> T028
    T021 --> T028
    T016["T016 audit unpublished-with-progress"] --> DEPLOY1
    T017["T017 audit status values"] --> DEPLOY1
    T028 --> DEPLOY1(["deploy P1"])
    DEPLOY1 --> P3["T030–T039 Semantics"]
    P3 --> P4["T040–T047 Content & UX"]
    P4 --> P5["T048–T051 Convergence"]
    P5 --> P6["T052–T057 Polish"]
```

### Phase dependencies

- **Phase 1 (Setup)**: none.
- **Phase 2 (Integrity)**: depends on Phase 1. **Blocks everything.**
- **Phase 3 (Semantics)**: depends on Phase 2 being **deployed** — its code assumes the status enums exist in the database it talks to.
- **Phases 4, 5, 6**: each depends on the previous one.

### Within Phase 2

- Tests (T004–T008) are written and failing before the implementation they cover.
- T011 (auto-generate) and T013 (delete dead service) precede T018 (enums): the enum migration must not have to accommodate the deleted service's status vocabulary.
- Contract tasks T021–T026 precede T040 (BFF proxy), which needs `CoreApiClient` to expose the calls it forwards to.
- T012 is a decision, not a code change; it can be made any time before T028.

### Parallel opportunities

- T004, T005, T006, T007, T008, T013, T027 touch different files and can run together.
- T030, T031, T032 touch different new test files and can run together.

---

## Implementation strategy

### MVP first (Phase 1 + Phase 2)

1. T001–T003: branch, verify, commit the in-flight A1 work.
2. Complete Phase 2.
3. **Stop**: run the two audits (T016, T017). Deploy only after both are recorded.
4. Re-plan Phases 3–6 against what the migration and the audits showed — those phases are written at workstream granularity on purpose.

### After each phase

Re-run the acceptance scenarios in [spec.md](./spec.md) §4 and tick the tasks in this file.

---

## Notes

- [P] tasks touch different files with no dependency on an incomplete task.
- `[Item]` maps a task to the spec workstream item it closes, for traceability.
- Commit after each task or logical group; Conventional Commits; no commit without the repository owner's go-ahead.
- Phases 3–6 are expected to be regenerated after Phase 2 is deployed.
