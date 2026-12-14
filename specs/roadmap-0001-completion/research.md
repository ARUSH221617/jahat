# Research & Decisions: Roadmap Feature — Completion

**Feature**: `roadmap-0001` | **Date**: 2026-12-07 | **Input**: [spec.md](./spec.md), [roadmap-0000 as-is audit](../roadmap-0000-current-state/spec.md)

Resolves the "NEEDS CLARIFICATION" items from the plan's Technical Context. Every decision below was checked against the source at the working tree of 2026-12-07; where a decision depends on something that could not be measured from the repository, that is stated.

---

## Summary of decisions

| # | Topic | Decision |
|---|---|---|
| R1 | Test runner for core-api | Node's built-in runner (`node:test`) through `tsx`; no new dependency |
| R2 | Save algorithm | Keep the 2-pass, ID-preserving sync already in the working tree; add a real-database test |
| R3 | Transaction timeout | Measure first; raise the limit or batch writes only if the measurement requires it |
| R4 | Unknown enum values in a save payload | Reject with 400 instead of silently coercing |
| R5 | Publish default | Drafts everywhere; `/publish` is the only way to publish |
| R6 | Learner response for an unpublished roadmap | 404 `ROADMAP_NOT_FOUND` |
| R7 | Enforcing publish gating against live data | Audit production first; decide per affected roadmap |
| R8 | Status columns | Prisma enums, preceded by a distinct-value audit |
| R9 | Dead roadmap implementation | Delete `roadmaps.service.ts` |
| R10 | Divergent shared-types block | Delete; no re-export |
| R11 | BFF → core-api proxy auth | Existing internal-service path in `authenticate` |
| R12 | Node rewards | Export the existing `grantRewards`; idempotency keyed on node completion |
| R13 | Auto-generate strategy | Contract enum reduced to `linear` |
| R14 | Vertical canvas | Delete |
| R15 | `course_default` demo roadmap | Move to the seed script |

---

## R1 — Test runner for core-api

**Decision**: Run core-api tests with Node's built-in `node:test` runner via the existing `tsx` dev dependency. Script: `"test": "tsx --test \"test/modules/**/*.test.ts\""`.

**Rationale**: Two tracked files (`backups.test.ts`, `roadmap_save.test.ts`) already use `node:test`; three more are plain assertion scripts that also run under `--test`. No new dependency, and the constitution's "Testing" line names Jest while the repo is split — `apps/web` runs Jest, core-api runs `node:test`.

**Alternatives considered**:
- *Add Jest to core-api* — matches the constitution's wording, but adds a dependency and config for a package that already has a working convention. Rejected; the constitution wording should be amended instead (see "Constitution drift").
- *Leave unwired* — the regression rule for the hardest-blocking gap (G1/G6/G7) is a test that never ran. Rejected.

**Verified**: `pnpm --filter @jahat/core-api test` → 32 tests, 5 suites, 0 failures (2026-12-07). `--test` glob patterns need Node ≥ 21; the Docker image is `node:22-alpine`.

**Known limitation**: `test/modules/lessons.test.ts` swallows all errors and attempts a real `prisma` call when a database is reachable. It does not fail without one, but it is not hermetic. Tracked as a P1 cleanup task.

---

## R2 — Save algorithm

**Decision**: Keep `saveCourseRoadmap` (transactional, diff-based, 2-pass) as the single implementation, and add one integration test that runs it against real Postgres.

**Rationale**: The algorithm is the one the BFF already used in production, its 16 unit cases pass, and it preserves node ids — which is what keeps `UserNodeProgress` rows attached. What is missing is proof that it behaves the same through a real `Prisma.TransactionClient` (FK ordering, `onDelete: SetNull`/`Cascade`, `Prisma.DbNull`).

**Alternatives considered**:
- *Rewrite as bulk `createMany`/`deleteMany`* — fewer round trips, but cannot update existing rows per-node in one statement in Prisma 5. Rejected for now; revisit under R3 if measurement demands it.

---

## R3 — Transaction timeout

**Decision**: Measure before changing anything. If saving the largest real roadmap approaches Prisma's default interactive-transaction timeout (5 s), pass an explicit `timeout` to `$transaction` first; batch the two passes only if that still is not enough.

**Rationale**: The save issues two sequential statements per node. Whether that is a problem depends on roadmap size and database round-trip time, neither of which is knowable from the repository. The production database is remote (Supabase), so the number must be measured there or against a comparable connection — not against `127.0.0.1`.

**Status (2026-12-07)**: **Unmeasured against production; no timeout change made.** The local
integration test (`roadmap_save.integration.test.ts`) saves a 3-node roadmap twice plus a
removal pass against `127.0.0.1` in ~0.3–0.7 s end to end, which says nothing about a remote
round trip. The production number (largest real roadmap, remote Supabase) still has to be
taken before deploy; the default 5 s stays until then, and the batching option remains open.
This item is **not** closed by this branch.

---

## R4 — Unknown enum values in a save payload

**Decision**: Reject an unknown `type` or `unlockType` with 400 `INVALID_ROADMAP_PAYLOAD` instead of coercing it to the schema default.

**Rationale**: The current code coerces (a deliberate choice to fix a former 500). But a silent coerce turns a client bug — or a client newer than the server sending a node type the server does not know — into wrong data that nobody notices. A 400 is visible and recoverable.

**Trade-off**: Changes behavior written in the uncommitted A1 work and its test ("falls back to the schema default for an empty or unknown type / unlockType"). That test would be inverted. Needs the author's agreement — recorded as a task with a decision flag, not applied.

---

## R5 — Publish default

**Decision**: A roadmap is created as a draft (`isPublished = false`) on every path. `/publish` is the only operation that changes publish state. core-api's `/publish` rejects publishing a roadmap with zero nodes, as the BFF already does.

**Rationale**: The schema default is `false` and the BFF creates drafts; only core-api's batch-save create path (`?? true`) and auto-generate (`isPublished: true`) publish by default. Once publish state gates what learners see (A2), a default of "published" means an admin who saves a half-built roadmap has shipped it.

**Consequence**: New roadmaps are invisible to learners until an admin publishes them. That is the intended behavior, and it is acceptance scenario 8.

---

## R6 — Learner response for an unpublished roadmap

**Decision**: 404 with error code `ROADMAP_NOT_FOUND`, for both `GET .../roadmap` and `GET .../roadmap/progress`. ADMIN and SUPER_WRITER receive the draft.

**Rationale**: The spec offered 404 or 403. 404 does not reveal that a draft exists, and it is what the endpoint already returns when there is no roadmap — so a learner cannot tell "not yet" from "never", which is the same answer the Flutter app already handles. The client already maps this error to its empty state.

**Alternatives considered**: *403* — more informative for enrolled learners, but leaks the existence of unpublished content and adds a second error path to handle in the app.

---

## R7 — Enforcing publish gating against live data

**Status (2026-12-07)**: **Not run.** Needs a production query:
`SELECT r.id, r.courseId, count(ur.id) AS user_roadmaps, count(unp.id) AS progress_rows FROM "Roadmap" r LEFT JOIN "UserRoadmap" ur ON ur."roadmapId" = r.id LEFT JOIN "UserNodeProgress" unp ON unp."userRoadmapId" = ur.id WHERE r."isPublished" = false GROUP BY r.id;`
Deploy of the publish gate (A2) is blocked until the count is recorded here with a
per-roadmap decision (publish, or accept hiding). Not closed by this branch.

**Decision**: Before A2 ships, count roadmaps with `isPublished = false` that have `UserRoadmap` or `UserNodeProgress` rows in production, and decide per roadmap whether to publish it or accept hiding it.

**Rationale**: Learners currently see every roadmap regardless of the flag, and the BFF creates roadmaps as drafts. Enforcing the gate would hide any such roadmap mid-course. Whether any exist is a property of production data, which is not reachable from this repository.

**Status**: Not audited. Blocking for A2's deployment, not for its implementation.

---

## R8 — Status columns

**Status (2026-12-07)**: **Not run against production.** Needs
`SELECT DISTINCT status FROM "UserNodeProgress"; SELECT DISTINCT status FROM "UserRoadmap";`.
The migration (`20261207120000_roadmap_status_enums`) is written to tolerate strays: it maps
`MASTERED/DONE/PASSED` (any case) → `COMPLETED`, `STARTED` → `IN_PROGRESS`, and any other
unknown value → `LOCKED` (`IN_PROGRESS` for `UserRoadmap`) **before** the type change, so the
deploy cannot fail on an unexpected value. The audit is still required so the mapping is
confirmed rather than assumed; record the distinct values here before deploy.

**Decision**: Convert `UserRoadmap.status` and `UserNodeProgress.status` from `String` to Prisma enums (`UserRoadmapStatus`, `NodeProgressStatus`), after auditing the distinct stored values in production.

**Rationale**: An enum conversion fails on any value outside the enum. Strays are plausible: the deleted `roadmaps.service.ts` vocabulary includes `MASTERED`, which is not a valid node status. The audit and mapping must precede the migration.

**Wire format**: unchanged — the enum serializes to the same strings, so the Flutter models and the OpenAPI schema need no change.

---

## R9 — Dead roadmap implementation

**Decision**: Delete `server/core-api/src/modules/roadmaps/roadmaps.service.ts` and `test/modules/roadmap.test.ts` (which only imports a threshold constant from it).

**Rationale**: No caller imports it. It is a third implementation of the roadmap domain with a private status vocabulary, a hard-coded 75% pass threshold, a write of `Roadmap.id` into `UserNodeProgress.userRoadmapId` (a foreign-key violation if ever executed), and an XP/gem award with no unlock check. Leaving it in place means A3's enum migration has to accommodate its vocabulary and A4 has two reward implementations to reason about.

**Verified**: `git grep` for `roadmaps.service` matches only the test file and the retired spec-001 task list.

---

## R10 — Divergent shared-types block

**Decision**: Delete the roadmap block from `packages/shared-types/src/index.ts`. Do not re-export from `api-contracts`.

**Rationale**: No `.ts`/`.tsx` source imports `@jahat/shared-types` at all (`git grep`), so nothing migrates. A re-export would create an export with no consumer.

**Alternatives considered**: *Re-export from api-contracts as the spec originally proposed* — deferred until the first consumer exists (constitution Principle V).

---

## R11 — BFF → core-api proxy authentication

**Decision**: The BFF calls core-api through `CoreApiClient`, which already sends `X-Internal-Service-Key`; `authenticate` in `server/core-api/src/middleware/auth.ts` already honours it. The BFF forwards the admin's identity (role and user id) so core-api's `requireRoles` / `requirePermission` still make the authorization decision.

**Rationale**: The spec named a `requireServiceKey` middleware that does not exist. The mechanism it intended is already present.

**Open detail**: How the admin's identity travels alongside the service key needs a look at `request.internalService` and how `requireRoles` behaves for an internal-service request. Resolved in the C1 task, not here.

---

## R12 — Node rewards

**Decision**: Export the existing `grantRewards` from `server/core-api/src/modules/gamification/achievement.service.ts` (or add a thin exported sibling) and call it from `completeRoadmapNodeForUser`. Idempotency comes from the completion itself: rewards are granted only on the transition into `COMPLETED`, never on a repeat call.

**Rationale**: There is one XP/gem implementation today (`grantRewards`, private, upserts `petState`). A second one in the roadmap module is what the deleted `roadmaps.service.ts` did. Keying on the state transition needs no new table.

---

## R13 — Auto-generate strategy

**Decision**: Reduce `RoadmapAutoGenerateRequest.strategy` in `docs/openapi.json` to the single value `linear`, and reject other values.

**Rationale**: Only `linear` is implemented. An accepted-but-ignored enum value is a false promise in a typed contract.

---

## R14 — Vertical canvas

**Decision**: Delete `apps/jahat_app/lib/widgets/roadmap/vertical_roadmap_canvas.dart` and `apps/jahat_app/lib/widgets/roadmap/biome_strip.dart` (plus `biome_tile.dart` if only they use it), and remove the tests that exercise them from `apps/jahat_app/test/roadmap_phase1_test.dart` — that file also tests the live horizontal canvas, so it must not be deleted wholesale.

**Rationale**: Built and tested but never reachable from `RoadmapPage`. Keeping unreachable UI costs maintenance and misleads readers of the codebase.

---

## R15 — `course_default` demo roadmap

**Decision**: Remove the hard-coded demo roadmap from the learner `GET` handler; provide it through the seed script instead. The Flutter app shows an explicit empty state with a course picker when there is no enrollment.

**Rationale**: A route that returns a roadmap for a course that does not exist is a special case every consumer has to know about.

---

## Constitution drift (for a separate constitution update)

Found while checking this feature against `.specify/memory/constitution.md`; not changed here, because the constitution requires its own explicit update.

- **Testing** says "Jest for unit/integration logic". `apps/web` runs Jest; `server/core-api` runs `node:test`. Suggest: "Jest (`apps/web`) or the platform's native runner `node:test` (`server/core-api`)".
- **Code Health** names `turbo run check`; no package defines a `check` script. The commands that exist are `turbo run build` (each package's `build` is a `tsc` type check) and `turbo run test`.
