# Specification: Roadmap Feature — Completion Roadmap (To-Be)

**Spec ID**: `roadmap-0001`
**Created**: 2026-12-06
**Status**: Planned — Phase P1 in progress (see [plan.md](./plan.md), [tasks.md](./tasks.md))
**Depends on**: `specs/roadmap-0000-current-state/spec.md` (gap register G1–G25)
**Goal**: Close every verified gap in the roadmap feature so that admin-authored roadmaps survive, gating semantics are real, rewards flow, and the two save backends converge into one contract.

---

## 1. Target Architecture (north star)

```
┌──────────────┐   /api/v1/courses/:id/roadmap*   ┌─────────────────────┐
│ Flutter app  │ ◀──────────────────────────────▶ │ core-api (single    │
│ offline-first│   contract: packages/api-contracts   source of truth) │
└──────────────┘                                  └─────────▲───────────┘
┌──────────────┐   /api/admin/courses/[id]/roadmap/**  │
│ Admin panel  │ ──────────────────────────────────────┘ (BFF becomes a thin
│ thin BFF     │   proxy → core-api, zero direct Prisma  proxy, no logic)
└──────────────┘
```

**Single save implementation** in core-api (`roadmap_builder.service.ts`), stable node IDs, transactional, progress-preserving.

---

## Clarifications

### Session 2026-12-07

Decisions below were taken on the spec author's standing instruction to apply the recommended option for each open decision point (DP1–DP4) and the review findings of 2026-12-07.

- Q: Keep the single `requiredNodeId` chain or migrate to an edge table? → A: Keep the chain; defer the edge table (DP1).
- Q: Wire the vertical canvas or delete it? → A: Delete it (DP2).
- Q: Ship the adaptive auto-generate strategy? → A: Descope; contract enum is `linear` only (DP3).
- Q: Where does the `course_default` demo roadmap live? → A: Seed script only, removed from route code (DP4).
- Q: Unpublished roadmap requested by a learner: 404 or 403? → A: 404 `ROADMAP_NOT_FOUND` for every non-preview role.
- Q: New roadmap saved through core-api: published or draft by default? → A: Draft (`isPublished=false`), matching the schema default and the BFF.
- Q: What happens to `roadmaps.service.ts`? → A: Delete it in P1; it has no callers.
- Q: Is anything re-exported from `api-contracts` to replace the deleted `shared-types` block? → A: No, until a consumer exists.

---

## 2. Workstreams

### WS-A — Backend Convergence & Data Integrity *(P0 — blocks everything)*

**A1. Unify save logic (fixes G1, G6, G7)** — *implemented in the working tree, uncommitted; remaining work listed below*
- `handleSaveRoadmap` runs `saveCourseRoadmap` inside a `$transaction` with a **diff-based 2-pass node sync** (ported from the BFF route): preserve server node IDs, resolve client `temp-*` IDs, delete removed nodes, set prerequisites in pass 2.
- `saveCourseRoadmapGraph` dead code is replaced by `saveCourseRoadmap`, the single implementation the route calls.
- Regression rule: saving an unchanged roadmap must not orphan or delete any `UserNodeProgress` row. Test: save twice, assert progress rows intact (`test/modules/roadmap_save.test.ts`, 16 cases).
- Remaining for A1:
  - **Real-database test.** The 16 cases run against a hand-written fake of the Prisma transaction client. Add one integration test against real Postgres that saves twice through a real `$transaction` and asserts the progress rows and node ids survive.
  - **Transaction timeout.** The route opens the transaction with default options (Prisma interactive-transaction timeout 5 s) and the save does two sequential round trips per node. Measure with the largest production roadmap; if it approaches the limit, pass an explicit `timeout` and/or batch pass 1 and pass 2.
  - **Unknown `type` / `unlockType` is silently coerced** to the schema default instead of rejected. Decide: reject with 400 `INVALID_ROADMAP_PAYLOAD` (recommended — a silent coerce turns a client bug into wrong data).
  - **Auto-generate still destroys progress (fixes G28).** Both backends' auto-generate delete every node and recreate them, so regenerating a course wipes its `UserNodeProgress` rows; core-api's version is also not transactional. Make core-api's auto-generate build its node list and pass it through `saveCourseRoadmap` (matching generated lesson nodes to existing nodes by `lessonId` so they keep their ids), inside the same transaction.

**A1b. Delete `roadmaps.service.ts` (fixes G26)**
- Remove `server/core-api/src/modules/roadmaps/roadmaps.service.ts` and the `roadmap.test.ts` that only imports its threshold constant. It is a third roadmap implementation with no callers: it returns `posX/posY`, uses a private status vocabulary (`COMPLETED`/`MASTERED`/`FAILED`), hard-codes a 75% pass threshold, writes a `Roadmap.id` into `UserNodeProgress.userRoadmapId`, and awards XP/gems with no unlock check.

**A2. Publish gating (fixes G4, G27)**
- **Pre-task — production data audit.** Before the gate is enforced, count roadmaps with `isPublished=false` that have `UserRoadmap`/`UserNodeProgress` rows. The BFF creates roadmaps as drafts and learners currently see them regardless; enforcing the gate hides any such roadmap. If the count is non-zero, decide per roadmap (publish it, or accept hiding it) before deploying.
- Learner `GET /:courseId/roadmap` and `.../progress` return **404 `ROADMAP_NOT_FOUND`** when `isPublished=false`. ADMIN/SUPER_WRITER may preview drafts. (The `course_default` demo is removed in D10.)
- **One publish default.** Today the schema default is `false` but core-api publishes by default: batch-save's create path uses `isPublished ?? true` and auto-generate hard-codes `isPublished: true`. Change both to create drafts. A roadmap reaches learners only through `/publish`.
- **One publish rule.** core-api's `/publish` toggle must reject publishing a roadmap with zero nodes (400), as the BFF already does.

**A3. Prisma enums + status transitions (fixes G24)**
- **Pre-task — value audit.** Enum conversion fails on any stored value outside the enum. Before migrating, select the distinct `status` values in `UserRoadmap` and `UserNodeProgress` on production and map strays (`MASTERED` from the deleted `roadmaps.service.ts` vocabulary → `COMPLETED`).
- Convert `UserRoadmap.status` / `UserNodeProgress.status` strings to Prisma enums matching `NodeProgressStatus`. The wire format is unchanged (same strings), so the Flutter models need no change.
- Implement `IN_PROGRESS` on first node attempt, `FAILED` on failed exam attempt below threshold (unlockScore), AVAILABLE/LOCKED recomputation in sync.

**A4. Server-verified completion (fixes G3, G14)**
- `completeRoadmapNodeForUser` validates: node is AVAILABLE for user; for exam nodes requires a passed `ExamSubmission` (or ≥ unlockScore); score/stars derived server-side from evidence, client value clamped to it. A completion attempt on a LOCKED node is rejected with 409 and grants nothing.
- On completion, grant `xpReward`/`gemsReward` through the existing gamification code path (idempotent per node). The current path is the non-exported `grantRewards` in `server/core-api/src/modules/gamification/achievement.service.ts` (upserts `petState`); export it or add a sibling rather than writing a second XP/gem implementation.
- On completion, grant `xpReward`/`gemsReward` through the existing gamification service (idempotent per node).

**A5. Unlock semantics (fixes G2)**
- Implement full `NodeUnlockType` evaluation in `syncUserRoadmapProgress`:
  - `MIN_SCORE`: unlocked when requiredNodeId score ≥ unlockScore
  - `STARS_COUNT`: unlocked when requiredNodeId stars ≥ unlockScore (as star threshold)
  - `MANUAL_BY_ADMIN`: only an admin action flips LOCKED→AVAILABLE (new admin endpoint `POST .../nodes/:nodeId/unlock`)
  - `PREVIOUS_COMPLETED`: current behavior
- Support graph (not just chain): honor `requiredNodeId` as sole gate; document single-prerequisite limitation or migrate to an edge table (decision point, see §5).

### WS-B — Contract & Types (fixes G8, G10, G11)

**B1.** Add `completeNode` to `packages/api-contracts` typed client; regenerate schema from OpenAPI.
**B2.** Delete the divergent roadmap block from `packages/shared-types` (`NodeType`, `NodeProgressStatus`, `RoadmapNode`, `RoadmapEdge`, `RoadmapGraph`, `RoadmapProgress`). No `.ts`/`.tsx` source imports `@jahat/shared-types`, so nothing has to be migrated. Do **not** re-export from api-contracts until a consumer exists (YAGNI).
**B3.** Fix `config`/`canvasConfig` types. The OpenAPI source already declares `canvasConfig` as nullable object and node `config` as object (`docs/openapi.json` `RoadmapBatchUpsertRequest` / `RoadmapNodeInput`), so the `Record<string, never>` in `packages/api-contracts/src/schema.ts` is a stale generated file: regenerate. Then decide whether to define a typed `CanvasConfig` (panX, panY, zoom, theme) in the schema — only when the Flutter app starts reading it (D8).
**B4.** Either implement `RoadmapAutoGenerateRequest.strategy` (branching = one node per prerequisite-graph; adaptive = insert diagnostic nodes) or restrict the contract enum to `linear` until built.
**B5.** Batch-save must not change publish state on either backend: strip `isPublished` from the BFF payload schema and stop applying it in core-api's `saveCourseRoadmap`. `/publish` is the only way to publish (see also A2).

### WS-C — Admin Panel Completion (fixes G11, G23, G19, G25)

**C1.** BFF routes become thin proxies to core-api, removing direct Prisma writes. Contract/tests unchanged. *(Constitution Principle I: `apps/web` must not write the database directly.)* Use the existing internal-service path — `authenticate` in `server/core-api/src/middleware/auth.ts` accepts an `X-Internal-Service-Key` header matching `INTERNAL_SERVICE_KEY`, and `CoreApiClient` already sends it; forward the admin's identity so core-api's `requireRoles`/`requirePermission` still decide.
**C2.** Add roadmap title/description editing inputs to builder header; wire the unused undo icon to a client-side history stack (min: undo last node add/move/delete).
**C3.** Remove or exercise per-node PUT/DELETE endpoints (recommend: remove from both until a real consumer exists — YAGNI per repo guidelines).
**C4.** Roadmap-level admin index: list all roadmaps with publish status under `/admin/roadmaps` (read-only v1). Register the page and its `/api/admin/*` route in `apps/web/src/proxy.ts` with `hasPerm(...)`.
**C5.** Add tests: core-api integration tests for publish gating (unpublished → 404 for learner, visible for admin), and web tests for the build→save→publish flow, cycle detection blocking save, and publish with 0 nodes failing. Use the repo's existing web runner (`jest`) unless a real browser journey is needed; add Playwright only for the build→save→publish→learner-visible flow.
**C6.** Wire `config` editing into inspector (per-node extras: e.g. consultation duration, task checklist).

### WS-D — Flutter App Completion (fixes G5, G9, G12, G13, G16, G17, G18, G20, G21)

**D1. sqflite schema fix (G5):** migrate `node_progress` PK to `(user_id, node_id)` composite; `markNodeProgressSynced` keyed by both; drop legacy `roadmap_node_progress` dual-write behind a one-time migration.
**D2. Real content for READING_LESSON / CONSULTATION / TASK (G9):** reading → in-app Markdown viewer of lesson text; task → submission form (text/photo upload) with admin-reviewable status; consultation → link/booking flow. Each with proper completion scoring (not hardcoded stars=3).
**D3. Offline robustness (G12):** unsynced badge on roadmap page when `is_synced=false` rows exist; retry with backoff in `OfflineSyncService`; surfaced in profile/sync status.
**D4. Attempts & FAILED path (G13):** increment `attempts` on every exam/lesson attempt start; show FAILED state styling on node (Rive input) with retry affordance.
**D5. Rewards UI (G14):** XP/gems toast + gamification header update on node completion (consumes server-granted rewards from A4).
**D6. Wire vertical canvas behind a setting (G16)** (or delete it — decision point).
**D7. Fix `_scrollToChapter` spacing to shared constant (G17)**; extract node spacing/positions into one `RoadmapLayoutConstants`.
**D8. Honor `canvasConfig`/`config` (G18)**: apply zoom/pan defaults from canvasConfig; parse node `config` extras added in C6.
**D9. Delta refresh (G20)**: conditional GET (`If-None-Match`/updatedAt check) instead of full force-refresh on lesson/exam return; keep force-refresh only on explicit pull.
**D10. Remove `course_default` fallback (G21)**: no-enrollment → explicit empty state with course picker; remove hardcoded demo roadmap from core-api (G22) or gate to seed-only.
**D11. Tests**: offline completion fallback, unlock-type evaluation, multi-user sqflite migration, FAILED path.

### WS-E — Accessibility & Polish
- Pinch-zoom evaluation for canvas (P3, only if authored roadmaps exceed viewport — tied to C2/D8).
- Localize placeholder empty-state copy (G25) and verify Semantics labels on all node states.

---

## 3. Phasing & Dependencies

| Phase | Contains | Depends on |
|---|---|---|
| **P1 — Integrity** | A1 (finish), A1b, A2, A3, B1, B2, B5, test wiring | — |
| **P2 — Semantics** | A4, A5, D1, D4, B3 | P1 |
| **P3 — Content & UX** | D2, D5, C1, C2, C3, C4, C6, D7, D8 | P2 |
| **P4 — Convergence** | B4, D3, D9, D10, D11 | P3 |
| **P5 — Polish** | C5, D6, WS-E | P4 |

Each phase ships independently testable value; P1 is the hard blocker (saving today can corrupt progress references).

**Re-phasing note.** C1 (BFF → thin proxy) moved from P4 to P3: the constitution forbids direct database writes from `apps/web`, and the single save implementation it depends on exists after P1. A1b (delete `roadmaps.service.ts`) moved into P1 because A3's enum migration must not have to accommodate its private status vocabulary. P2–P5 are re-planned once P1's migration has run against a real database.

---

## 4. Acceptance Scenarios

1. **Given** an admin saves a roadmap twice with no changes, **When** a learner re-opens the roadmap, **Then** all prior node progress, stars, and completion states are intact.
2. **Given** an unpublished roadmap, **When** a student calls the learner GET endpoints, **Then** they receive 404; when an admin previews, they see the draft.
8. **Given** an admin batch-saves a new roadmap or auto-generates one without touching publish, **When** a student requests it, **Then** it is a draft and they receive 404.
3. **Given** a node with `MIN_SCORE` unlock 80, **When** the learner scores 75 on the prerequisite exam, **Then** the next node stays LOCKED; at 85 it becomes AVAILABLE.
4. **Given** a client POSTs complete with score 100 on a locked node, **Then** the server rejects it (409) and no rewards are granted.
5. **Given** a completed node with xpReward 50, **When** completion is verified server-side, **Then** the gamification ledger increments exactly once, and the Flutter app shows the reward.
6. **Given** two accounts used on one device offline, **When** both complete nodes and sync, **Then** each user's progress syncs independently with no cross-marking.
7. **Given** the admin panel and core-api, **When** any roadmap save occurs through either path, **Then** identical node IDs are preserved (single backend proxy path).

---

## 5. Decision Points (resolved 2026-12-07)

| # | Decision | Resolution |
|---|---|---|
| DP1 | Keep single `requiredNodeId` chain vs migrate to `RoadmapEdge` table for true graphs | **Keep the chain.** Edge table deferred until a real branching curriculum is requested (YAGNI); A5 documents the limitation |
| DP2 | Vertical canvas: wire or delete | **Delete.** No mobile UX owner committed to it |
| DP3 | Adaptive auto-generate strategy | **Descoped.** Contract enum is `linear` only (B4) |
| DP4 | `course_default` demo roadmap | **Seed script only**, removed from route code (D10) |

To reopen any of these, edit the matching item in §2 and the Clarifications entry above; do not add a second answer for the same question.

---

## 6. Out of Scope

- Multi-prerequisite graph editor UI (DP1 deferred)
- Real-time collaborative editing of roadmaps
- Roadmap versioning/branching beyond simple undo (C2 minimal history)
- Parent portal roadmap views (separate feature per `v2 — PRD.md`)
