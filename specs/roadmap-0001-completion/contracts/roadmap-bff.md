# Contract: Admin BFF roadmap routes (`apps/web`)

**Feature**: `roadmap-0001` | **Date**: 2026-12-07 | **Spec**: [spec.md](../spec.md)
**Applies to**: `apps/web/src/app/api/admin/courses/[id]/roadmap/**` (spec item C1)
**Upstream**: [roadmap-api.md](./roadmap-api.md)

## Target

Each BFF route keeps its path, method, request shape and response shape — the builder UI does not change — and stops writing Prisma directly. It authenticates the admin, authorizes with `hasPerm(role, "courses.access")`, then forwards to core-api through `CoreApiClient` with the `X-Internal-Service-Key` header.

| BFF route | Method | Forwards to (core-api) |
|---|---|---|
| `/api/admin/courses/[id]/roadmap` | `GET` | `GET /api/v1/courses/:courseId/roadmap` (as admin preview — returns drafts) |
| `/api/admin/courses/[id]/roadmap` | `POST` | `POST /api/v1/courses/:courseId/roadmap` |
| `/api/admin/courses/[id]/roadmap/publish` | `PATCH` | `POST /api/v1/courses/:courseId/roadmap/publish` |
| `/api/admin/courses/[id]/roadmap/auto-generate` | `POST` | `POST /api/v1/courses/:courseId/roadmap/auto-generate` |
| `/api/admin/courses/[id]/roadmap/nodes/[nodeId]` | `PUT`, `DELETE` | **removed** (no caller) |

## Behaviour the BFF must keep

These are what the builder relies on today. The proxy must not change them.

| Behaviour | Today | After C1 |
|---|---|---|
| Unauthenticated request | 401 `{ error: "Unauthorized" }` | same, decided in the BFF before forwarding |
| Authenticated without `courses.access` | 403 `{ error: "Forbidden: insufficient permissions" }` | same, decided in the BFF before forwarding |
| Publishing a roadmap with zero nodes | 400 `{ error: "امکان انتشار نقشه راه خالی وجود ندارد. ابتدا حداقل یک مرحله ایجاد کنید." }` | same status and message — core-api now enforces it too (`EMPTY_ROADMAP`); the BFF maps that error to the Persian message |
| Saving a roadmap that does not exist yet | creates it | same (a draft) |
| Cycle in the saved graph | 400 with the cyclic node ids | same, forwarded from core-api |
| Request body carries `isPublished` on batch save | ignored | rejected by core-api with 400 `INVALID_ROADMAP_PAYLOAD`; the BFF passes the error through |

## Identity forwarding — to resolve in the C1 task

core-api's admin routes use `requireRoles('ADMIN','SUPER_WRITER')` and `requirePermission('courses.access')`, which read `request.authUser`. A request authenticated only by the internal service key may not have an `authUser`. Before implementing, read `authenticate` in `server/core-api/src/middleware/auth.ts` to see what `request.internalService` carries, and choose one:

1. Forward the admin's bearer token alongside the service key, so `requireRoles`/`requirePermission` see the real admin. **Preferred** — core-api makes its own authorization decision.
2. If (1) is not possible without changing the client, extend the internal-service path to carry the acting user's id and role, and have `requireRoles`/`requirePermission` honour it.

Do not bypass authorization on the core-api side for internal-service calls.

## Out of scope

- The admin page's server-side load (`apps/web/src/app/(admin)/admin/courses/[id]/roadmap/page.tsx`) also reads Prisma directly. Reads are not what Principle I prohibits ("state mutations"), so it is left as is.
