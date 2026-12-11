# Implementation Plan: Roadmap Feature — Completion

**Branch**: `roadmap-0001-completion` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/roadmap-0001-completion/spec.md`
**As-is audit**: [roadmap-0000](../roadmap-0000-current-state/spec.md) (gap register G1–G27)

---

## Summary

Close every verified gap in the roadmap feature so that admin-authored roadmaps survive being re-saved, gating means what the data model says it means, rewards flow exactly once, and the two save backends converge into one contract.

Primary requirement: one save implementation in core-api that preserves node ids, and server-side enforcement of the rules (publish state, unlock type, verified completion) that every layer currently only models.

Technical approach: five phases. P1 fixes data integrity and the contract (it is the hard blocker — re-saving a roadmap through core-api today orphans learner progress). Each later phase depends on the previous one being deployed and observed. P2–P5 are planned at workstream granularity and are re-planned once P1's migration has run against a real database.

**Where things stand**: P1's first item (A1) is already implemented in the working tree, uncommitted, with 16 passing unit tests. This plan starts from there.

---

## Technical Context

**Language/Version**: TypeScript 5.x on Node 22 (Fastify 5), Dart 3.6 / Flutter 3.x

**Primary Dependencies**: Fastify 5, Prisma ORM (`server/core-api` declares `^5.20.0`), React 19 / Next.js 16, hooks_riverpod, sqflite

**Storage**: PostgreSQL 16 (Prisma in `server/core-api`), sqflite on the client

**Testing**: `node:test` via `tsx` for `server/core-api`; Jest for `apps/web`; `flutter test` for `apps/jahat_app`. Playwright only for the one real browser journey (C5).

**Target Platform**: Linux server (Docker), web, Android/iOS/Windows Flutter

**Constraints**: RTL Persian-first; Zero-Mock four-state UI; offline-first client sync; constitution Principle I (no direct database writes from `apps/web`)

**Scale/Scope**: one roadmap per course; single-prerequisite chains (DP1); tens of nodes per roadmap

**NEEDS CLARIFICATION**: all resolved in [research.md](./research.md) except one measurement that cannot be taken from the repository — the transaction duration of saving the largest real roadmap (R3). It is a P1 task.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Gate 1 (Modular Boundaries)**: All new write logic lives in `server/core-api`. **Pre-existing violation carried forward, with a fix scheduled**: the admin BFF routes (`apps/web/src/app/api/admin/courses/[id]/roadmap/**`) write Prisma directly. See Complexity Tracking.
- [x] **Gate 2 (Shared Contracts & Zero-Mock)**: Contract changes are made in `docs/openapi.json` and regenerated into `packages/api-contracts` before the server implements them (B1, B3, B4). New UI states (FAILED node, reward toast, unsynced badge, empty state with course picker) implement Loading, Empty, Error and Offline where they are containers.
- [x] **Gate 3 (RTL & Persian-First)**: No layout change touches the video seekbar or formula rendering. New Persian copy (D2 forms, D10 empty state, WS-E) is written RTL with logical properties.
- [x] **Gate 4 (Security & RBAC)**: The new `/admin/roadmaps` page and its `/api/admin/*` route are registered in `apps/web/src/proxy.ts` with `hasPerm(...)` (C4). The new admin unlock endpoint sits behind `requireRoles('ADMIN','SUPER_WRITER')` + `courses.access` (A5). The BFF proxy keeps deciding authorization in the BFF and core-api decides it again (C1).
- [x] **Gate 5 (YAGNI & Simplicity)**: Net deletion in P1 (dead service, divergent types, two endpoints). Four decision points resolved toward "do less" (DP1–DP4). No new tables; no new dependencies.

### Constitution drift found (not changed by this plan)

- The constitution's Testing line says Jest; `server/core-api` uses `node:test`. P1 formalizes the existing runner rather than adding Jest. Recommend amending the constitution separately.
- The constitution's Code Health line names `turbo run check`; no package defines `check`. The working commands are `turbo run build` and `turbo run test`.

---

## Project Structure

### Documentation (this feature)

```text
specs/roadmap-0001-completion/
├── spec.md              # Requirements (amended 2026-12-07)
├── plan.md              # This file
├── research.md          # Decisions R1–R15
├── data-model.md        # Entities, enums, state machine, migration risks
├── quickstart.md        # Validation scenarios
├── contracts/
│   ├── roadmap-api.md   # core-api endpoints
│   └── roadmap-bff.md   # admin BFF proxy contract
└── tasks.md             # Task list
```

### Source Code

```text
docs/openapi.json                                   # Contract source of truth
packages/api-contracts/src/{schema.ts,index.ts}     # Generated types + typed client
packages/shared-types/src/index.ts                  # Divergent roadmap block deleted

server/core-api/
├── prisma/schema.prisma                             # status enums
├── src/modules/courses/courses.routes.ts            # Roadmap routes (learner + admin)
├── src/modules/roadmaps/roadmap_builder.service.ts  # Single save, sync, completion, unlock
├── src/modules/roadmaps/roadmaps.service.ts         # DELETED
├── src/modules/gamification/achievement.service.ts  # grantRewards exported
├── test/modules/roadmap_save.test.ts                # Unit tests (fake tx)
└── test/modules/roadmap_save.integration.test.ts    # Real Postgres

apps/web/src/
├── app/api/admin/courses/[id]/roadmap/**            # Thin proxies to core-api
├── app/(admin)/admin/roadmaps/page.tsx              # NEW: roadmap index
├── app/(admin)/admin/courses/[id]/roadmap/          # Builder (title/description inputs, undo)
├── components/admin/roadmap/                        # Inspector config editing
├── lib/validations/roadmap.ts                       # isPublished stripped from batch schema
└── proxy.ts                                         # /admin/roadmaps registered

apps/jahat_app/lib/
├── models/roadmap/                                  # Unchanged wire format
├── provider/roadmap_provider.dart                   # Delta refresh, rewards, unsynced count
├── services/database/roadmap_dao.dart               # Composite PK migration
├── services/sync/offline_sync_service.dart          # Retry with backoff
├── pages/roadmap/                                   # FAILED state, spacing constants, content sheets
```

**Structure Decision**: No new package or service. Server logic stays in the existing `roadmaps` module; the roadmap routes remain in `courses.routes.ts` (moving them to their own file is out of scope — it would enlarge the diff without changing behaviour).

---

## Phase design

### Phase P1 — Integrity

**Goal**: Saving a roadmap never loses learner progress; publish state and the contract mean one thing on every path.

**Depends on**: nothing. **Starts from**: A1 in the working tree.

| Work | Artifacts | Spec item |
|---|---|---|
| Wire core-api tests into `pnpm test` | `server/core-api/package.json` (`test` script) — **done** | — |
| Prove the save against real Postgres | `test/modules/roadmap_save.integration.test.ts` | A1 |
| Measure and, if needed, raise the transaction timeout | `courses.routes.ts` | A1 |
| Delete the dead third implementation | remove `roadmaps.service.ts`, `roadmap.test.ts` | A1b |
| Publish gating for learners, draft by default, one publish rule | `courses.routes.ts`, `roadmap_builder.service.ts` | A2 |
| Status enums + migration | `schema.prisma`, migration, `roadmap_builder.service.ts` | A3 |
| Contract: `completeNode`, `isPublished` removed, `strategy` = `linear`, regenerated types | `docs/openapi.json`, `packages/api-contracts` | B1, B3, B4, B5 |
| Delete the divergent shared-types block | `packages/shared-types/src/index.ts` | B2 |

**Two audits gate deployment, not implementation**: distinct stored `status` values (R8) and roadmaps learners use while unpublished (R7).

**Checkpoint**: Acceptance scenarios 1, 2, 6 (server side), 7, 8. All core-api tests green under `pnpm test`.

---

### Phase P2 — Semantics

**Goal**: Unlock rules and completion are enforced by the server.

**Depends on**: P1 deployed; enum migration applied.

| Work | Spec item |
|---|---|
| Verified completion, 409 on locked/unpassed, rewards once | A4 |
| Full `unlockType` evaluation; admin unlock endpoint | A5 |
| sqflite composite primary key; drop legacy table | D1 |
| Attempts and FAILED state | D4 |
| `CanvasConfig` typed only when the app reads it | B3 |

**Checkpoint**: Acceptance scenarios 3, 4, 5.

---

### Phase P3 — Content & UX

**Goal**: Every node type has real content; the builder is usable; the web app stops writing the database.

**Depends on**: P2.

| Work | Spec item |
|---|---|
| BFF routes become thin proxies (fixes the Gate 1 violation) | C1 |
| Remove per-node endpoints | C3 |
| Title/description inputs, undo stack, inspector `config` editing | C2, C6 |
| `/admin/roadmaps` index | C4 |
| Reading / task / consultation node content | D2 |
| Reward toast and header update | D5 |
| Shared layout constants; honour `canvasConfig` | D7, D8 |

**Checkpoint**: Acceptance scenario 7 end-to-end through the admin panel.

---

### Phase P4 — Convergence

**Goal**: Remove the remaining placeholders and make offline sync robust.

**Depends on**: P3.

| Work | Spec item |
|---|---|
| Unsynced badge, retry with backoff | D3 |
| Delta refresh on return from a lesson/exam | D9 |
| Remove `course_default`; seed-only demo; empty state with course picker | D10 |
| Flutter tests: offline completion, unlock evaluation, multi-user migration, FAILED path | D11 |

---

### Phase P5 — Polish

**Goal**: Confidence and cleanliness.

**Depends on**: P4.

| Work | Spec item |
|---|---|
| Web tests: build → save → publish → learner-visible; cycle blocks save; empty publish fails | C5 |
| Delete the vertical canvas | D6 |
| Localize empty-state copy; verify Semantics labels on every node state | WS-E |

---

## Post-design constitution re-check

- Gate 1: the violation is pre-existing, is named in Complexity Tracking, and is fixed in P3 (C1). No new direct database access is added.
- Gate 2: every contract change has a task before its implementation.
- Gates 3–5: unchanged from the pre-design check.

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Constitution I — `apps/web` BFF routes write Prisma directly (pre-existing) | Not needed by this plan; it is the current state. The plan cannot delete the BFF write path in P1 because the builder has no other way to save until core-api's save is proven (A1 real-database test) and the proxy auth detail is resolved ([contracts/roadmap-bff.md](./contracts/roadmap-bff.md)) | *Fix it first, in P1* — rejected: routing the builder through core-api's save before that save is verified against a real database would move the data-loss risk (G1/G6), not remove it. The order is: make core-api's save safe (P1), then move the builder onto it (P3) |

---

## Risks

| Risk | Phase | Handling |
|---|---|---|
| Enum migration fails on an unexpected stored value | P1 | Audit distinct values before migrating (R8) |
| Enforcing publish gating hides a roadmap learners use | P1 | Audit before deploying (R7) |
| Save exceeds the transaction timeout on a large roadmap | P1 | Measure; raise `timeout` or batch (R3) |
| P2–P5 plans go stale while P1 is in progress | all | P2–P5 are at workstream granularity here and are re-planned after P1 |
| Rejecting unknown enum values breaks a client that relied on coercion | P1 | R4 is flagged as a behaviour change and needs the A1 author's agreement |
