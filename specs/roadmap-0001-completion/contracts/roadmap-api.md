# Contract: Roadmap HTTP API (core-api)

**Feature**: `roadmap-0001` | **Date**: 2026-12-07 | **Spec**: [spec.md](../spec.md) | **Data model**: [data-model.md](../data-model.md)
**Source of truth**: `docs/openapi.json` → regenerated into `packages/api-contracts/src/schema.ts` by `pnpm --filter @jahat/api-contracts build:contracts`

Base path: `/api/v1/courses/:courseId/roadmap`. All bodies are JSON. Every error response has the shape `{ success: false, error: <CODE>, message: string }`.

Legend: **unchanged** · **changed** · **new**

---

## Learner endpoints

### `GET /api/v1/courses/:courseId/roadmap` — **changed**

Auth: none required; an optional bearer token identifies an admin previewing a draft.

| Case | Status | Body |
|---|---|---|
| Published roadmap | 200 | `{ roadmap: Roadmap }` |
| No roadmap for the course | 404 | `error: "ROADMAP_NOT_FOUND"` |
| **Unpublished, caller is not ADMIN/SUPER_WRITER** | **404** | **`error: "ROADMAP_NOT_FOUND"`** |
| **Unpublished, caller is ADMIN/SUPER_WRITER** | **200** | **`{ roadmap: Roadmap }`** |

**Removed**: the hard-coded `course_default` demo roadmap. A course without a roadmap returns 404.

### `GET /api/v1/courses/:courseId/roadmap/progress` — **changed**

Auth: optional bearer token.

Same publish rule as above (404 for non-admins when unpublished). For an authenticated learner the response is `{ userRoadmap: UserRoadmapProgress, progress: UserRoadmapProgress }` after recomputing node states.

### `POST /api/v1/courses/:courseId/roadmap/nodes/:nodeId/complete` — **changed**

Auth: required.

Request: `{ score?: number (0–100), stars?: number (0–3) }` — both optional; used only as a hint and clamped to server-derived values.

| Case | Status | Body |
|---|---|---|
| Completed | 200 | `{ userRoadmap, progress, rewards: { xp: number, gems: number } }` |
| **Node is LOCKED for this learner** | **409** | **`error: "NODE_LOCKED"`** |
| **Exam node without a passing submission** | **409** | **`error: "NODE_NOT_PASSED"`** |
| Node does not belong to this course's roadmap | 404 | `error: "NODE_NOT_FOUND"` |
| Node or roadmap missing | 404 | `error: "NODE_NOT_FOUND"` |

Rules:
- `rewards.xp` / `rewards.gems` are the node's `xpReward` / `gemsReward` on the transition into `COMPLETED`, and `0` on a repeat call.
- A repeat call for an already-completed node returns 200 with `rewards: { xp: 0, gems: 0 }`.

---

## Admin endpoints

Auth: ADMIN or SUPER_WRITER with permission `courses.access`.

### `POST /api/v1/courses/:courseId/roadmap` (batch save) — **changed**

Request: `RoadmapBatchUpsertRequest` = `{ title?, description?, canvasConfig?, nodes: RoadmapNodeInput[] }`

| Case | Status | Body |
|---|---|---|
| Saved | 200 | `{ course, roadmap: Roadmap }` |
| **Payload contains `isPublished`** | **400** | **`error: "INVALID_ROADMAP_PAYLOAD"`** |
| **Unknown `type` or `unlockType` on any node** | **400** | **`error: "INVALID_ROADMAP_PAYLOAD"`** |
| Duplicate node `id` in payload | 400 | `error: "INVALID_ROADMAP_PAYLOAD"` |
| Cycle in prerequisites | 400 | `error: "CYCLIC_DEPENDENCY_DETECTED"`, `cycle: string[]` |
| Course not found | 404 | `error: "Course not found"` |

Rules:
- Existing nodes keep their `id`s. Prerequisites given as `temp-*` ids are resolved.
- **A roadmap created by this call is a draft** (`isPublished = false`).
- `PUT` on the same path is the same operation.

### `POST /api/v1/courses/:courseId/roadmap/publish` — **changed**

Request: `{ isPublished: boolean }`

| Case | Status | Body |
|---|---|---|
| Toggled | 200 | `{ success: true, isPublished: boolean }` |
| **`isPublished: true` and the roadmap has zero nodes** | **400** | **`error: "EMPTY_ROADMAP"`** |
| No roadmap for the course | 404 | `error: "ROADMAP_NOT_FOUND"` |

### `POST /api/v1/courses/:courseId/roadmap/auto-generate` — **changed**

Request: `RoadmapAutoGenerateRequest` — `strategy` enum reduced to `["linear"]`.

| Case | Status | Body |
|---|---|---|
| Generated | 200 | `{ roadmap: Roadmap }` |
| **`strategy` other than `linear`** | **400** | **`error: "INVALID_ROADMAP_PAYLOAD"`** |

Rules:
- **The generated roadmap is a draft.**
- **Regenerating keeps existing nodes.** Generated nodes are matched to existing ones by `lessonId` (and position for chapter exams) and passed through `saveCourseRoadmap`, so nodes that remain keep their `id` and their `UserNodeProgress` rows. Today both backends delete every node and recreate them, which wipes learner progress on every regeneration.

### `POST /api/v1/courses/:courseId/roadmap/nodes/:nodeId/unlock` — **new**

Auth: ADMIN or SUPER_WRITER. Request: `{ userId: string }`

| Case | Status | Body |
|---|---|---|
| Unlocked | 200 | `{ success: true, progress: UserRoadmapProgress }` |
| Node's `unlockType` is not `MANUAL_BY_ADMIN` | 400 | `error: "NODE_NOT_MANUALLY_UNLOCKABLE"` |
| Node not in this roadmap | 404 | `error: "NODE_NOT_FOUND"` |

Effect: the learner's `UserNodeProgress` for the node goes `LOCKED → AVAILABLE`.

### `PUT` / `DELETE /api/v1/courses/:courseId/roadmap/nodes/:nodeId` — **removed**

No caller. Removed together with the BFF equivalents (spec item C3).

---

## Schema objects

| Object | Change |
|---|---|
| `RoadmapBatchUpsertRequest` | **`isPublished` property removed** |
| `RoadmapAutoGenerateRequest.strategy` | **enum reduced to `["linear"]`** |
| `RoadmapNodeInput.config` | **unchanged in source** (`type: object`); the generated type must reflect it |
| `Roadmap.canvasConfig` | **unchanged in source** (`type: object, nullable`); the generated type must reflect it |
| `UserNodeProgress.status` | enum `["LOCKED","AVAILABLE","IN_PROGRESS","COMPLETED","FAILED"]` (values unchanged) |
| `UserRoadmapProgress.status` | enum `["IN_PROGRESS","COMPLETED"]` (values unchanged) |
| `CompleteRoadmapNodeResponse` | **new**: `{ userRoadmap, progress, rewards: { xp: number, gems: number } }` |

---

## Typed client (`packages/api-contracts/src/index.ts`)

`CoreApiClient.roadmap` gains and loses:

```ts
completeNode: (courseId: string, nodeId: string, data?: { score?: number; stars?: number }) =>
  Promise<{ userRoadmap: UserRoadmapProgress; progress: UserRoadmapProgress; rewards: { xp: number; gems: number } }>;
// removed
updateNode; deleteNode;
```
