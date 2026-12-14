# Data Model: Roadmap Feature — Completion

**Feature**: `roadmap-0001` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)
**Authoritative schema**: `server/core-api/prisma/schema.prisma` (models `Roadmap`, `RoadmapNode`, `UserRoadmap`, `UserNodeProgress`)

This document records the target state. Only the sections marked **change** require a migration; everything else already exists and is listed because the tasks refer to it.

---

## 1. Entities

### 1.1 `Roadmap` — no structural change

One per course.

| Field | Type | Constraint |
|---|---|---|
| `id` | String (cuid) | PK |
| `courseId` | String | unique |
| `title` | String | required |
| `description` | String? | nullable |
| `gradeId` | String? | nullable |
| `isPublished` | Boolean | default `false` — **semantics change** (see §3) |
| `canvasConfig` | Json? | nullable |

### 1.2 `RoadmapNode` — no change

| Field | Type | Constraint |
|---|---|---|
| `id` | String (cuid) | PK — **stable across saves** |
| `roadmapId` | String | FK → `Roadmap`, cascade |
| `chapterId` / `lessonId` / `examId` | String? | nullable, `SetNull` |
| `type` | `RoadmapNodeType` | default `VIDEO_LESSON` |
| `order` | Int | default 0 |
| `positionX` / `positionY` | Float | default 0 |
| `xpReward` / `gemsReward` | Int | default 50 / 5 |
| `isRequired` | Boolean | default true |
| `unlockType` | `NodeUnlockType` | default `PREVIOUS_COMPLETED` |
| `unlockScore` | Float? | nullable; threshold for `MIN_SCORE` / `STARS_COUNT` |
| `requiredNodeId` | String? | self-relation `NodeHierarchy`, `SetNull` |
| `config` | Json? | nullable |

**Decision (DP1)**: prerequisites stay a single-parent self-relation. A node has at most one prerequisite. A many-to-many edge table is out of scope.

### 1.3 `UserRoadmap` — **change: `status` becomes an enum**

| Field | Type | Constraint |
|---|---|---|
| `id` | String (cuid) | PK |
| `userId` | String | FK → `User`, cascade |
| `roadmapId` | String | FK → `Roadmap`, cascade |
| `status` | **`UserRoadmapStatus`** (was `String`) | default `IN_PROGRESS` |
| `currentOrder` | Int | default 1 |

Uniqueness: `(userId, roadmapId)`.

### 1.4 `UserNodeProgress` — **change: `status` becomes an enum**

| Field | Type | Constraint |
|---|---|---|
| `id` | String (cuid) | PK |
| `userRoadmapId` | String | FK → **`UserRoadmap`**, cascade |
| `nodeId` | String | FK → `RoadmapNode`, cascade |
| `userId` | String | FK → `User`, cascade |
| `status` | **`NodeProgressStatus`** (was `String`) | default `LOCKED` |
| `score` | Float? | nullable |
| `stars` | Int | 0–3 |
| `attempts` | Int | default 0 |
| `completedAt` | DateTime? | nullable |

Uniqueness: `(userRoadmapId, nodeId)`. Index: `(userId, status)`.

Note: `userRoadmapId` references `UserRoadmap.id`, not `Roadmap.id`.

---

## 2. Enums

### Existing, unchanged

```
RoadmapNodeType  = VIDEO_LESSON | READING_LESSON | MINI_EXAM | BOSS_BATTLE | FINAL_EXAM | CONSULTATION | TASK
NodeUnlockType   = PREVIOUS_COMPLETED | MIN_SCORE | STARS_COUNT | MANUAL_BY_ADMIN
```

### **New**

```
UserRoadmapStatus = IN_PROGRESS | COMPLETED

NodeProgressStatus = LOCKED | AVAILABLE | IN_PROGRESS | COMPLETED | FAILED
```

These are the values already stored as strings and already used by the Flutter enum `NodeProgressStatus` (`apps/jahat_app/lib/models/roadmap/node_progress_model.dart`). The wire format does not change.

---

## 3. Behavioural rules on the data

### 3.1 Publish state (`Roadmap.isPublished`)

- Every create path sets `false`. Only `POST .../roadmap/publish` changes it.
- Publishing a roadmap with zero `RoadmapNode` rows is rejected (400).
- Learner `GET .../roadmap` and `GET .../roadmap/progress` return 404 `ROADMAP_NOT_FOUND` when `isPublished = false`, except for ADMIN / SUPER_WRITER.

### 3.2 Save (`saveCourseRoadmap`)

- Runs in one transaction.
- A submitted node whose `id` is an existing node of this roadmap is updated in place — its `id` never changes.
- A submitted node with any other `id` (including `temp-*`) is created; `temp-*` ids used as `requiredNodeId` are resolved to the new server ids.
- Nodes of the roadmap absent from the payload are deleted; their `UserNodeProgress` rows cascade.
- A `requiredNodeId` that does not point at a submitted node, or points at the node itself, is stored as `null`.
- A cycle anywhere in the submitted graph rejects the whole save (400 `CYCLIC_DEPENDENCY_DETECTED`); nothing is written.
- The payload does not carry `isPublished`.

**Invariant to protect**: saving an unchanged roadmap leaves every `UserNodeProgress` row untouched.

### 3.3 Node progress state machine (`UserNodeProgress.status`)

```
                    (first attempt starts)           (attempt passes)
   LOCKED ────────────────────────────▶ IN_PROGRESS ──────────────▶ COMPLETED
     ▲                                      │                            │
     │                                      │ (attempt ends below        │ rewards granted once,
     │ (admin unlock, or the                 │  the node's threshold)     │ on this transition only
     │  prerequisite is satisfied)           ▼                            ▼
  AVAILABLE ◀──────────────────────────── FAILED
     │                                      │
     └──── (first attempt starts) ─────────┘
                    (retry starts)
```

| Transition | Trigger |
|---|---|
| `LOCKED → AVAILABLE` | the prerequisite is satisfied per the node's `unlockType` (§3.4), or an admin unlocks the node |
| `AVAILABLE → LOCKED` | recomputation finds the prerequisite no longer satisfied |
| `AVAILABLE → IN_PROGRESS` | the learner starts an attempt (lesson opened, exam started) |
| `IN_PROGRESS → COMPLETED` | completion verified server-side (§3.5) |
| `IN_PROGRESS → FAILED` | an attempt ends below the node's threshold |
| `FAILED → IN_PROGRESS` | the learner retries (the only way out of `FAILED`) |

`FAILED` is reached only from `IN_PROGRESS` and left only by a retry. A failed node is always retryable; it never returns to `LOCKED`.

### 3.4 Unlock evaluation (`RoadmapNode.unlockType`)

| `unlockType` | Unlocked when |
|---|---|
| `PREVIOUS_COMPLETED` | `requiredNodeId` is set: that node is `COMPLETED`. Not set: the previous node in `order` is `COMPLETED` |
| `MIN_SCORE` | the prerequisite node's `score ≥ unlockScore` |
| `STARS_COUNT` | the prerequisite node's `stars ≥ unlockScore` (used as a star threshold) |
| `MANUAL_BY_ADMIN` | never automatic — only `POST .../nodes/:nodeId/unlock` by an admin |

A `MIN_SCORE` / `STARS_COUNT` node without a `requiredNodeId` falls back to the previous node in `order`.

### 3.5 Verified completion

- The node must be `AVAILABLE` or `IN_PROGRESS` for the learner; otherwise 409, nothing written, no rewards.
- Exam nodes (`MINI_EXAM`, `BOSS_BATTLE`, `FINAL_EXAM`) require a passed `ExamSubmission` for the node's `examId`, or a score at or above `unlockScore` when it is set.
- `score` and `stars` are derived server-side from that evidence. A client-supplied value is clamped to it.
- `xpReward` and `gemsReward` are granted on the transition into `COMPLETED` only.

### 3.6 Offline mirror (Flutter, sqflite)

**Change**: table `node_progress` primary key becomes `(user_id, node_id)`. `markNodeProgressSynced` is keyed by both columns.

**Change**: table `roadmap_node_progress` (legacy, dual-written) is dropped in a one-time migration.

---

## 4. Migration and data risks

| Risk | Where | Mitigation |
|---|---|---|
| Stored `status` values outside the new enums | `UserRoadmap`, `UserNodeProgress` | Audit distinct values in production before the migration; map strays (e.g. `MASTERED` → `COMPLETED`) |
| Roadmaps with `isPublished = false` that learners use today | `Roadmap` | Audit before enforcing the gate; decide per roadmap |
| Transaction timeout on large roadmaps | `saveCourseRoadmap` | Measure with the largest real roadmap; raise `timeout` or batch if needed |
| Multi-account devices: existing `node_progress` rows keyed by `node_id` alone | sqflite | Migration must keep the row belonging to the active user and discard or re-key others |

---

## 5. Out of scope for the data model

- Many-to-many prerequisites (`RoadmapEdge`).
- Roadmap versioning or branching.
- A rewards ledger table (idempotency relies on the completion transition).
