# Quickstart & Validation: Roadmap Feature — Completion (`roadmap-0001`)

**Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Tasks**: [tasks.md](./tasks.md)

How to run the checks that prove a phase works. Commands are run from the repository root unless stated otherwise.

---

## Prerequisites

```bash
pnpm install
pnpm infra:up                                  # local Postgres, Redis, MinIO
pnpm --filter @jahat/core-api db:generate      # Prisma client
```

`server/core-api/.env` must point `DATABASE_URL` at a **local** database for the integration test (T004). Never run it against a shared or production database: it creates and deletes rows.

---

## 0. What passes today (before any new work)

```bash
pnpm --filter @jahat/core-api exec tsc --noEmit
pnpm --filter @jahat/core-api test
```

Expected: type check clean; `tests 32`, `fail 0`. The 16 cases under `saveCourseRoadmap (diff-based 2-pass node sync)` are the A1 regression rule.

---

## Phase P1 — Integrity

### Save preserves progress (acceptance scenario 1)

```bash
pnpm --filter @jahat/core-api test
```

Expected: every case in the `saveCourseRoadmap` suite passes — in particular *saving an unchanged roadmap keeps node ids and leaves every progress row intact*.

Against a real database, once T004 exists:

```bash
pnpm --filter @jahat/core-api exec tsx --test test/modules/roadmap_save.integration.test.ts
```

Expected: passes (not skips) when local Postgres is up, and reports that a second unchanged save left every `UserNodeProgress` row in place.

### Auto-generate preserves progress (G28)

Same two commands; the cases added in T005 must pass. Manual check: in the admin panel, open a course with learner progress, run auto-generate, then confirm the learner's completed nodes are still completed.

### Publish gating (acceptance scenarios 2 and 8)

```bash
pnpm --filter @jahat/core-api exec tsx --test test/modules/roadmap_publish.test.ts
```

Expected (after T006/T014/T015):

| Request | Result |
|---|---|
| anonymous `GET …/roadmap`, roadmap unpublished | 404 `ROADMAP_NOT_FOUND` |
| learner `GET …/roadmap`, roadmap unpublished | 404 `ROADMAP_NOT_FOUND` |
| admin `GET …/roadmap`, roadmap unpublished | 200 |
| anyone `GET …/roadmap`, roadmap published | 200 |
| `POST …/roadmap/publish` `{ "isPublished": true }` on a roadmap with no nodes | 400 `EMPTY_ROADMAP` |
| batch-save a new roadmap, then request it as a learner | 404 (it is a draft) |

### Same node ids through either path (acceptance scenario 7)

Save the same roadmap twice through core-api's batch save and confirm in the database that `RoadmapNode.id` values did not change between saves.

### Pre-deploy audits (no code)

Both must be recorded in [research.md](./research.md) before Phase P1 is deployed.

Status values (R8):

```sql
SELECT status, COUNT(*) FROM "UserRoadmap" GROUP BY status;
SELECT status, COUNT(*) FROM "UserNodeProgress" GROUP BY status;
```

Every value must be in `IN_PROGRESS | COMPLETED` and `LOCKED | AVAILABLE | IN_PROGRESS | COMPLETED | FAILED` respectively, or mapped in the migration (T019).

Unpublished roadmaps in use (R7):

```sql
SELECT r.id, r.course_id, r.title,
       (SELECT COUNT(*) FROM "UserRoadmap" u WHERE u.roadmap_id = r.id)  AS learners
FROM "Roadmap" r
WHERE r.is_published = false
  AND EXISTS (SELECT 1 FROM "UserRoadmap" u WHERE u.roadmap_id = r.id);
```

A non-empty result means enforcing the gate will hide a roadmap that learners are using. Decide per row before deploying.

### Phase gate

```bash
pnpm --filter @jahat/core-api test
pnpm --filter @jahat/core-api exec tsc --noEmit
pnpm --filter @jahat/api-contracts build
pnpm --filter @jahat/shared-types build
```

All green, and both audits recorded.

---

## Phase P2 — Semantics

Run after P1 is deployed. Expected results per [spec.md](./spec.md) §4:

```bash
pnpm --filter @jahat/core-api exec tsx --test test/modules/roadmap_completion.test.ts test/modules/roadmap_unlock.test.ts
cd apps/jahat_app && flutter test test/roadmap_unlock_test.dart test/roadmap_dao_migration_test.dart test/roadmap_failed_state_test.dart
```

| Scenario | Expected |
|---|---|
| 3 — prerequisite scored 75, `MIN_SCORE` 80 | next node stays `LOCKED` |
| 3 — prerequisite scored 85 | next node becomes `AVAILABLE` |
| 4 — `POST …/complete` on a locked node | 409 `NODE_LOCKED`, no reward |
| 5 — complete a node with `xpReward` 50 | pet XP increases by 50 exactly once |
| 6 — two accounts complete nodes offline on one device, then sync | each syncs its own progress |

---

## Phases P3–P5

Re-planned once P1's migration has run against a real database (see plan.md). Until then, the per-task checks are the tests named in [tasks.md](./tasks.md).

---

## Full suite

```bash
pnpm test                    # every package that defines `test` (web: Jest, core-api: node:test)
cd apps/jahat_app && flutter test
```
