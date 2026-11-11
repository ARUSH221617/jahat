# Jahat Platform Security Guidelines & Access Control

This document specifies the security architecture, Role-Based Access Control (RBAC) model, media isolation rules, authentication lifecycles, and inter-service security standards for the Jahat platform.

---

## 1. Role-Based Access Control (RBAC) Hierarchy

The platform defines 5 distinct role categories in the `UserRole` enum:

```mermaid
graph TD
    ADMIN["ADMIN (Full Superuser)"]
    SUPER_WRITER["SUPER_WRITER (Lead Editor)"]
    WRITER["WRITER (Staff Content Creator)"]
    AGENT["AGENT (Autonomous AI Service)"]
    USER["USER (Learner / Public Guest)"]

    ADMIN --> SUPER_WRITER
    SUPER_WRITER --> WRITER
    ADMIN --> AGENT
    WRITER --> USER
```

### 1.1 Role Definitions & Capabilities
1. **`ADMIN`**:
   - Superuser access across all administrative panels, user management, financial records, and system settings.
   - Bypasses dynamic permission checks across all API routes.
2. **`SUPER_WRITER`**:
   - Lead educational editor.
   - Authoring, editing, direct blog publishing, and reviewing/approving `PostAction` and `MediaAction` requests from writers and agents.
   - Cannot manage system users, payment gateways, or global application settings.
3. **`WRITER`**:
   - Educational content author.
   - Can draft blog articles and upload media files into their personal directory.
   - **Restricted**: Cannot publish directly (`blog.needsApproval: true`). Cannot directly rename or delete assets; must create approval requests.
4. **`AGENT`**:
   - Autonomous background intelligence identity (`server/ai-service`).
   - Generates research drafts, outlines, and educational materials.
   - Submits output strictly as pending `PostAction` records for human review.
5. **`USER`**:
   - Public guest or enrolled student.
   - Access limited to public catalog, authenticated user dashboard, purchased courses, video streams, and personal quiz submissions.

---

## 2. Dynamic Permission Matrix

All staff operations evaluate granular permission keys (`apps/web/src/lib/permissions.ts` and `server/core-api`):

| Permission Key | Description | ADMIN | SUPER_WRITER | WRITER | AGENT |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `blog.create` | Draft new blog posts | ✅ | ✅ | ✅ | ✅ |
| `blog.edit` | Edit assigned blog drafts | ✅ | ✅ | ✅ | ✅ |
| `blog.delete` | Delete blog posts | ✅ | ❌ | ❌ | ❌ |
| `blog.needsApproval` | Changes require review | ❌ | ❌ | ✅ | ✅ |
| `blog.approveActions`| Approve `PostAction` reviews | ✅ | ✅ | ❌ | ❌ |
| `media.access` | Access media library | ✅ | ✅ | ✅ | ✅ |
| `media.viewAll` | Browse all user directories | ✅ | ❌ | ❌ | ✅ |
| `media.deleteDirect` | Directly delete media files | ✅ | ❌ | ❌ | ❌ |
| `media.editDirect` | Directly rename/move files | ✅ | ❌ | ❌ | ❌ |
| `media.requestApproval`| Create `MediaAction` request | ❌ | ✅ | ✅ | ✅ |
| `media.approveActions`| Approve/reject `MediaAction` | ✅ | ✅ | ❌ | ❌ |
| `courses.access` | Access course catalog builder| ✅ | ✅ | ✅ | ✅ |
| `exams.access` | View/evaluate exam submissions| ✅ | ✅ | ❌ | ❌ |
| `users.access` | Manage user accounts & roles | ✅ | ❌ | ❌ | ❌ |
| `settings.access` | System & integration settings | ✅ | ❌ | ❌ | ❌ |
| `memory.access` | Semantic RAG memory admin | ✅ | ❌ | ❌ | ✅ |

---

## 3. Route & Middleware Protection

### 3.1 Web Edge Proxy Guard (`apps/web/src/proxy.ts`)
- Edge middleware intercepts all requests matching:
  - `/admin/*`
  - `/api/admin/*`
  - `/dashboard/*`
  - `/chat/*`
  - `/cart/checkout`
- Session verification uses `getToken({ req, secret })`.
- For non-`ADMIN` staff visiting administrative routes, dynamic permissions are queried via `getPermissions(user.id, user.role)`:
  - If required permission evaluates `false`, returns `403 Forbidden` JSON or redirects to `/dashboard`.
- Headers injected downstream:
  - `x-user-id`: Authenticated user ID.
  - `x-user-role`: Role identifier string.

### 3.2 Core API Middleware (`server/core-api/src/middleware/auth.ts`)
- Fastify plugin verifies `Authorization: Bearer <jwt>`.
- Appends decoded user entity to `request.user`.
- Guard decorators:
  - `fastify.authenticate`: Validates JWT signature and expiration.
  - `fastify.authorize(roles, requiredPermission)`: Checks role and evaluates permission flags.

---

## 4. Media Isolation & Storage Security

To prevent unauthorized file access, accidental deletions, and cross-tenant leakage:

1. **Storage Path Scoping**:
   - Unless a user possesses the `media.viewAll` permission (or `ADMIN`), all S3 / Vercel Blob operations are strictly scoped to the user's isolated prefix:
     ```
     s3://jahat-storage/${userId}/...
     ```
   - Querying or listing files outside this prefix is blocked at the repository level.
2. **Action Approval Gate (`MediaAction`)**:
   - Direct deletion (`media.deleteDirect`) and modification (`media.editDirect`) are restricted to `ADMIN`.
   - Standard content authors (`WRITER`, `AGENT`) must create a `MediaAction` record:
     ```prisma
     model MediaAction {
       id          String            @id @default(cuid())
       type        MediaActionType   // DELETE, RENAME, MOVE
       status      ActionStatus      // PENDING, APPROVED, REJECTED
       fileKey     String
       requestedBy String
       reviewedBy  String?
       createdAt   DateTime          @default(now())
     }
     ```
   - The file operation is physically executed only when a user with `media.approveActions` approves the request.

---

## 5. Inter-Service Authentication

Communication between internal microservices (`core-api`, `ai-service`, `transcoder-worker`) must never use public user tokens.

### 5.1 Pre-Shared Master Service Key
- Used for high-trust internal endpoints (e.g., `POST /api/v1/posts/internal/draft`).
- Header: `X-Internal-Service-Key`.
- Server validates against `process.env.INTERNAL_SERVICE_KEY`. Grants master service scope `['*']`.

### 5.2 Scoped Service JWTs
- For scoped internal calls, client services generate a short-lived signed JWT:
  ```json
  {
    "service": "ai-service",
    "scopes": ["posts:write", "rag:read"],
    "exp": 1727092800
  }
  ```
- Guarded by Fastify `requireServiceAuth(requiredScope)`.

---

## 6. Authentication Lifecycles & Telecom Security

1. **OTP SMS Protection**:
   - Throttle: Maximum 1 OTP request per phone number every 120 seconds.
   - Lockout: 5 consecutive failed verification attempts locks the phone number for 15 minutes.
   - Code lifetime: 120 seconds. Generated cryptographically (`crypto.randomInt(100000, 999999)`).
2. **Tokens & Secrets**:
   - Access tokens: Short-lived JWT (15–60 minutes).
   - Refresh tokens: Stored in HTTP-only, secure, same-site cookies or SQLite secure storage on mobile.
   - `.env` files are strictly gitignored. Only `.env.example` placeholders are committed.
