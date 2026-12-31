# Jahat Platform — End-to-End Flows & Architecture Analysis (`flow.md`)

> Consolidated analysis of **Roles & Rules Flow**, **Ecosystem Flow**, **Services Flow**, **UI/UX Flow**, and **Customer Flow** across the Jahat monorepo.  
> Grounded in actual codebase definitions across `apps/web`, `apps/jahat_app`, `server/core-api`, `server/ai-service`, `server/transcoder-worker`, and `packages/*`.

---

## Table of Contents

1. [User / Admin / Staff Rules & RBAC Flow](#1-user--admin--staff-rules--rbac-flow)
2. [Ecosystem Flow](#2-ecosystem-flow)
3. [Services Flow](#3-services-flow)
4. [UI/UX Flow](#4-uiux-flow)
5. [Customer Flow](#5-customer-flow)
6. [Cross-Cutting Guardrails & Notable Codebase Notes](#6-cross-cutting-guardrails--notable-codebase-notes)

---

## 1. User / Admin / Staff Rules & RBAC Flow

### 1.1 Platform Roles (`enum UserRole`)

Defined in [schema.prisma](file:///home/antigravity/ARUSH221617/jahat/server/core-api/prisma/schema.prisma#L14-L20) and enforced by both the Next.js edge proxy ([proxy.ts](file:///home/antigravity/ARUSH221617/jahat/apps/web/src/proxy.ts)) and Fastify core-api middleware ([auth.ts](file:///home/antigravity/ARUSH221617/jahat/server/core-api/src/middleware/auth.ts)):

| Role | Primary Surface | Core Capabilities | Approval / Restriction Rules |
| :--- | :--- | :--- | :--- |
| **Guest (Unauthenticated)** | Web `(default)`, `(blog)`, `(auth)`, App `/` & `/login` | Browse landing, catalog, blog, free previews, cart | Blocked from `/cart/checkout`, `/dashboard`, `/chat`, `/admin`, `/api/user/*`, `/api/admin/*`, and non-GET `/api/media/*` |
| **`USER`** | Web `(dashboard)`, `(learn)`, Flutter App | Enroll & pay, watch HLS lessons, take quizzes/exams/boss battles, notes, chat, gamification, remedial, certificates | No `/admin` or `/chat` (agent studio) access; redirected to `/` from restricted web routes |
| **`WRITER`** | Web `/admin/blog`, `/admin/media`, `/admin/courses`, `/admin/books`, `/admin/podcasts`, `/admin/testimonials`, `/admin/ai` | Draft blog articles, upload media to own S3 prefix, view/edit content modules | `blog.needsApproval: true`, `media.requestApproval: true`; **cannot** delete directly, approve actions, or access users/orders/settings/backups/planner |
| **`SUPER_WRITER`** | Web `/admin` (Content, Editorial Review, Planner, Presets) | Create/edit & publish blog directly, approve/reject `PostAction` and `MediaAction`, manage exams/achievements/products/notifications/contacts/planner | **Cannot** delete blog posts directly, delete media directly (`media.deleteDirect: false`), delete planner flows, or access `coupons`, `transactions`, `orders`, `users`, `memory`, `mcp`, `settings`, `backups` |
| **`AGENT`** | Web `/chat` (`(agent)` route group) | Dedicated AI Agent chat & artifacts workspace; backend matrix also grants `planner.*`, `presets`, `memory`, `media.viewAll`, `backups.view/create/drill` | **Blocked from `/admin` and `/api/admin/*` in `proxy.ts`** (redirected to `/` or `401`); allowed only on `/chat` in the web UI |
| **`ADMIN`** | Full Web `/admin` & `/chat`, Core API, Swagger | Full system control: RBAC matrix, settings, backups/DR/restore, users, financials, direct blog & media delete/edit, MCP | Only `blog.needsApproval` and `media.requestApproval` return `false` by design (never gated behind approval queues) |
| **Internal Service** (`X-Internal-Service-Key`) | Server-to-server (`ai-service` → `core-api`) | Internal endpoints such as `POST /api/v1/posts/internal/draft` | Validated against `process.env.INTERNAL_SERVICE_KEY`; can optionally impersonate `x-user-id` / `x-user-role` |

---

### 1.2 Request Authentication & Authorization Gate Flow

```mermaid
flowchart TD
    Req["Incoming Request"] --> PublicCheck{"Public / Health / Ping /<br/>/api/auth/* (non-GET signout)?"}
    PublicCheck -->|Yes| Allow["Allow Through"]
    PublicCheck -->|No| TokenCheck{"Valid Token?<br/>(NextAuth JWT Cookie /<br/>Bearer JWT / SSE ?token=)"}

    TokenCheck -->|No| InternalKey{"Valid X-Internal-Service-Key<br/>(core-api only)?"}
    InternalKey -->|Yes| InjectService["Attach internalService &<br/>forwarded/default ADMIN authUser"]
    InternalKey -->|No| UnauthCheck{"Protected Page or API?"}
    UnauthCheck -->|API| R401["401 Unauthorized"]
    UnauthCheck -->|Page| LoginRedirect["Redirect to /login?redirectUrl=..."]
    UnauthCheck -->|Public Page| Allow

    TokenCheck -->|Yes| SessionCheck{"core-api: DeviceSession exists<br/>& not expired?"}
    SessionCheck -->|No| R401Revoked["401 Session Revoked/Expired"]
    SessionCheck -->|Yes| RoleCheck{"Route Scope?"}

    RoleCheck -->|"/chat"| ChatGate{"ADMIN or AGENT?"}
    ChatGate -->|Yes| Allow
    ChatGate -->|No| RedirectHome["Redirect to /"]

    RoleCheck -->|"/admin or /api/admin/*"| AdminGate{"Role Evaluation"}
    AdminGate -->|ADMIN| Allow
    AdminGate -->|AGENT| DenyAdmin["API: 401 / Page: Redirect /"]
    AdminGate -->|"WRITER / SUPER_WRITER / Other"| PermLookup["Load Dynamic Permissions<br/>(Setting key='permissions', 60s TTL cache)"]
    PermLookup --> RouteAllow{"isRouteAllowed(pathname, method, hasPerm)"}
    RouteAllow -->|Yes| Allow
    RouteAllow -->|No| DenyAdmin
```

---

### 1.3 Dynamic Permission Matrix Summary (40 Keys)

Source of truth: [permissions.ts](file:///home/antigravity/ARUSH221617/jahat/server/core-api/src/lib/permissions.ts#L3-L215). Persisted in PostgreSQL `Setting` table (`key = "permissions"`), cached in memory for 60 seconds, and invalidated on `savePermissions()`.

| Permission Group | Keys | `ADMIN` | `SUPER_WRITER` | `WRITER` | `AGENT` |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Blog Editorial** | `blog.create`, `blog.edit` | ✅ | ✅ | ✅ | ✅ |
| | `blog.delete` | ✅ | ❌ | ❌ | ❌ |
| | `blog.needsApproval` | ❌ | ❌ | ✅ | ✅ |
| | `blog.approveActions` | ✅ | ✅ | ❌ | ❌ |
| **Media & S3** | `media.access` | ✅ | ✅ | ✅ | ✅ |
| | `media.viewAll` | ✅ | ❌ | ❌ | ✅ |
| | `media.deleteDirect`, `media.editDirect` | ✅ | ❌ | ❌ | ❌ |
| | `media.requestApproval` | ❌ | ✅ | ✅ | ✅ |
| | `media.approveActions` | ✅ | ✅ | ❌ | ❌ |
| **Curriculum & Content** | `courses.access`, `books.access`, `podcasts.access` | ✅ | ✅ | ✅ | ✅ |
| | `contentCategories.access` | ✅ | ✅ | ❌ | ✅ |
| | `exams.access`, `achievements.access`, `products.access` | ✅ | ✅ | ❌ | ❌ |
| **Commerce & Users** | `coupons.access`, `transactions.access`, `orders.read`, `users.access` | ✅ | ❌ | ❌ | ❌ |
| **Comms & Feedback** | `notifications.access`, `contacts.access` | ✅ | ✅ | ❌ | ❌ |
| | `testimonials.access` | ✅ | ✅ | ✅ | ❌ |
| **AI, Planner & Presets** | `ai.access` | ✅ | ✅ | ✅ | ✅ |
| | `planner.access`, `planner.flow.create`, `planner.flow.execute`, `planner.flow.export`, `presets.access` | ✅ | ✅ | ❌ | ✅ |
| | `planner.flow.delete` | ✅ | ❌ | ❌ | ✅ |
| | `memory.access` | ✅ | ❌ | ❌ | ✅ |
| **Infra & Governance** | `mcp.access`, `settings.access` | ✅ | ❌ | ❌ | ❌ |
| | `backups.view`, `backups.create`, `backups.drill` | ✅ | ❌ | ❌ | ✅ |
| | `backups.restore` | ✅ | ❌ | ❌ | ❌ |

---

### 1.4 Editorial & Media Approval Rules Flow (`PostAction` / `MediaAction`)

```mermaid
sequenceDiagram
    autonumber
    actor Author as WRITER / AI Agent
    participant AdminUI as Admin Studio / Blog Editor
    participant Core as Core API (/api/v1)
    participant S3 as S3 / MinIO Storage
    participant DB as PostgreSQL
    actor Approver as SUPER_WRITER / ADMIN

    Note over Author,S3: Media Isolation Rule: prefix {userId}/
    Author->>AdminUI: Upload asset / Request edit or delete
    AdminUI->>Core: POST /api/v1/media/upload-url
    Core-->>AdminUI: Presigned URL scoped to {userId}/...
    AdminUI->>S3: PUT binary file

    alt Has media.deleteDirect / media.editDirect (ADMIN)
        Approver->>Core: Direct delete/edit execution
    else Requires Approval (WRITER / SUPER_WRITER / AGENT)
        Author->>Core: Create MediaAction (PENDING)
    end

    Author->>Core: Submit Blog Post
    alt Author is WRITER or AI Agent
        Core->>DB: Post (PENDING_REVIEW) + PostAction (PENDING)
    else Author is SUPER_WRITER or ADMIN
        Core->>DB: Publish directly (blog.needsApproval = false)
    end

    Approver->>AdminUI: Review /admin/blog/actions & /admin/media/approvals
    Approver->>Core: Approve / Reject
    Core->>DB: Update Action status + Publish Post / Mutate Media
```

---

## 2. Ecosystem Flow

How all applications, backend services, workers, data stores, packages, and external providers connect in the monorepo (`pnpm` + `Turborepo`).

```mermaid
flowchart TD
    classDef client fill:#e0f2fe,stroke:#0284c7,stroke-width:2px,color:#0369a1;
    classDef service fill:#f3e8ff,stroke:#9333ea,stroke-width:2px,color:#6b21a8;
    classDef worker fill:#ffedd5,stroke:#ea580c,stroke-width:2px,color:#c2410c;
    classDef data fill:#dcfce7,stroke:#16a34a,stroke-width:2px,color:#15803d;
    classDef external fill:#f1f5f9,stroke:#64748b,stroke-width:2px,color:#334155;
    classDef pkg fill:#fef9c3,stroke:#ca8a04,stroke-width:2px,color:#854d0e;

    subgraph Packages["Shared Packages (packages/)"]
        ApiContracts["api-contracts<br/>(OpenAPI 3.0 + Typed Client)"]:::pkg
        SharedTypes["shared-types<br/>(DTOs, Backups, Roadmap Geometry)"]:::pkg
        ConfigPkg["config<br/>(ESLint, Prettier, TSConfig)"]:::pkg
        TinyASR["tinyasr_flutter<br/>(On-Device STT Plugin)"]:::pkg
    end

    subgraph Clients["Client Layer (apps/)"]
        Web["apps/web (Next.js 16 + React 19)<br/>Port 3000 | Route Groups:<br/>(default), (blog), (auth), (dashboard),<br/>(learn), (admin), (agent), OAuth/MCP"]:::client
        Mobile["apps/jahat_app (Flutter 3.x / Dart 3.6)<br/>Android / iOS / Windows / Web<br/>Riverpod + SQLite Offline + GoRouter"]:::client
    end

    subgraph Backend["Backend Services (server/)"]
        CoreAPI["server/core-api (Fastify 5 + Prisma 6)<br/>Port 4000 (3001 dev)<br/>23 Route Prefixes + Swagger /docs"]:::service
        AIService["server/ai-service (Fastify 5 + BullMQ)<br/>Port 5000 (3002 dev)<br/>6 API Groups + RAG + Fallbacks"]:::service
    end

    subgraph Workers["Async Workers"]
        Transcoder["server/transcoder-worker<br/>Queue: video-transcoding-queue<br/>FFmpeg Multi-Bitrate HLS + AES-128"]:::worker
        AIWorkers["AI BullMQ Workers<br/>ai.tutor | ai.quiz | ai.exam<br/>ai.embedding | ai.blog"]:::worker
        BackupWorker["BackupsService Worker<br/>(Inside core-api)<br/>Snapshots, DR Drills & Restore"]:::worker
        CronJobs["Web Cron Routes<br/>(/api/cron/*)<br/>cleanup, content-refresh, daily-publisher,<br/>reconcile-payments, weekly-planner"]:::worker
    end

    subgraph Infra["Data & Storage Layer"]
        PG[("PostgreSQL 16 + pgvector<br/>Port 5432")]:::data
        Redis[("Redis 7.x<br/>BullMQ + Pub/Sub + Cache<br/>Port 6379")]:::data
        S3[("S3 / MinIO<br/>Raw MP4, Encrypted HLS, Images, Audio<br/>Ports 9000 / 9001")]:::data
    end

    subgraph External["External Gateways & Providers"]
        Zarinpal["Zarinpal Payment Gateway"]:::external
        OTP["Melipayamak SMS / Bale OTP"]:::external
        Telegram["Telegram Bot<br/>(Auth & Mentor Support)"]:::external
        LLMs["LLM Providers<br/>(OpenRouter / OpenAI / Gemini)"]:::external
        MCPClients["External MCP / OAuth Clients"]:::external
    end

    ApiContracts -.-> Web
    ApiContracts -.-> Mobile
    SharedTypes -.-> CoreAPI
    SharedTypes -.-> AIService
    TinyASR -.-> Mobile

    Web -->|REST + NextAuth/JWT| CoreAPI
    Web -->|SSE Stream| AIService
    MCPClients -->|"OAuth /.well-known/*, /authorize, /oauth/token"| Web
    Mobile -->|REST + Dio + Offline Sync| CoreAPI
    Mobile -->|SSE / Audio Stream| AIService

    CoreAPI -->|Prisma ORM| PG
    CoreAPI -->|Queues & Cache| Redis
    CoreAPI -->|Presigned URLs & Key Serve| S3
    CoreAPI -->|Payment Verify| Zarinpal
    CoreAPI -->|OTP Dispatch| OTP
    CoreAPI -.->|Bot Polling/Webhook| Telegram

    Redis --> Transcoder
    Redis --> AIWorkers
    Redis --> BackupWorker

    Transcoder -->|Raw MP4 / HLS Chunks| S3
    Transcoder -->|Status: READY / FAILED| PG

    AIService -->|pgvector Cosine Search| PG
    AIService -->|X-Internal-Service-Key| CoreAPI
    AIService -->|Inference & Embeddings| LLMs
    CronJobs --> Web
```

### Ecosystem Responsibilities Table

| Layer | Component | Responsibility |
| :--- | :--- | :--- |
| **Clients** | `apps/web` | Public marketing/catalog, SEO blog, OTP auth, cart/checkout, student LMS, One UI 6.x admin cockpit, AI agent studio, OAuth/MCP discovery |
| | `apps/jahat_app` | Mobile & Windows desktop learning arcade, Living World roadmap, HLS player with in-video quizzes, Boss Battles, Pet Sanctuary, offline SQLite + downloads, on-device STT (`tinyasr_flutter`) |
| **Core Backend** | `server/core-api` | Single Prisma owner for PostgreSQL; auth/sessions, courses/roadmaps, lessons/progress, exams/grading, gamification, remedial, chat, orders, media/keys, permissions, backups, sync, AI STT manifest |
| **AI Backend** | `server/ai-service` | Synchronous AI APIs (`/ai/v1/chat/stream`, `/quiz/generate`, `/exam/analyze`, `/audio/tts|stt`, `/biome-agent/*`, `/health/*`), `pgvector` RAG, LLM fallback manager, 5 BullMQ queues |
| **Media Worker** | `server/transcoder-worker` | Consumes `video-transcoding-queue`, transcodes raw MP4 to multi-bitrate HLS (1080p/720p/480p/360p) encrypted with AES-128, uploads segments + `master.m3u8` to S3 |
| **Automation** | `apps/web/src/app/api/cron/*` | Scheduled tasks: `cleanup`, `content-refresh`, `daily-publisher`, `reconcile-payments`, `weekly-planner` |
| **Contracts** | `packages/api-contracts`, `packages/shared-types` | OpenAPI 3.0 spec ([openapi.json](file:///home/antigravity/ARUSH221617/jahat/docs/openapi.json)), typed SDK, shared DTOs, roadmap geometry helpers |

---

## 3. Services Flow

### 3.1 Core API Domain Route Map (`/api/v1/*`)

Registered in [main.ts](file:///home/antigravity/ARUSH221617/jahat/server/core-api/src/main.ts#L225-L247):

| Prefix | Domain | Key Endpoints |
| :--- | :--- | :--- |
| `/api/v1/auth` | OTP & Sessions | `POST /send-otp`, `POST /verify-otp`, `POST /logout`, `GET / POST /session` |
| `/api/v1/orders` | Checkout & Payments | `POST /checkout`, `POST /verify` |
| `/api/v1/courses` & `/api/v1/roadmaps` | Curriculum & Graph | Course hierarchy, `GET /roadmaps` (published nodes, edges, unlock states) |
| `/api/v1/lessons` & `/api/v1/progress` | Video & Tracking | `GET /:id/stream`, `POST /progress/ping` |
| `/api/v1/learning` | Checkpoints & Notes | `GET/POST /lessons/:lessonId/checkpoints`, `PATCH/DELETE /checkpoints/:id`, `GET /notes`, `POST /lessons/:lessonId/notes`, `PATCH/DELETE /notes/:id` |
| `/api/v1/exams` | Quizzes, Exams & Grading | `GET /`, `GET /:id`, `POST /:id/start`, `POST /:id/submit`, `POST /:id/exit-events`, `GET/POST /lessons/:lessonId/quizzes`, `POST /quizzes/:quizId/submit`, `GET /submissions`, `GET /submissions/:id`, `POST /submissions/:id/grade` |
| `/api/v1/gamification` | RPG & Rewards | `GET /profile`, `GET /achievements`, `POST /achievements/check`, `POST /achievements/grant`, `GET /leaderboard`, `GET /pet`, `POST /pet/interact`, `POST /boss/battle` |
| `/api/v1/remedial` | Weakness Remediation | `GET /dashboard`, `POST /reassess` |
| `/api/v1/chat` | Multi-Channel Messaging | `GET /users/lookup`, `POST/GET/DELETE /contacts`, `GET/POST/DELETE /rooms`, `GET/POST/DELETE /rooms/:roomId/messages`, `POST /upload`, `POST /rooms/:roomId/turn`, `POST /messages/:messageId/read`, `POST/GET /stream` |
| `/api/v1/posts` | Blog & Editorial | `GET /`, `GET /:slugOrId`, `GET /admin/all`, `POST /internal/draft`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/v1/media` | Uploads, HLS & Keys | `POST /upload-url`, `PUT /upload/:id`, `PATCH /assets/:id/transcode`, `GET /assets`, `GET /key`, `GET /key/:id`, `GET /hls/*` (proxy) |
| `/api/v1/sync` | Offline Sync | `POST /batch`, `GET /status` |
| `/api/v1/permissions` | Dynamic RBAC | Role permission matrix & effective capabilities |
| `/api/v1/admin/backups` | Backup & DR | `GET /`, `GET /telemetry`, `GET /tables`, `GET /milestones` |
| `/api/v1/ai` | On-Device AI | `GET /stt/models` (TinyASR model manifest) |
| Other | Platform | `/users`, `/analytics`, `/notifications`, `/settings`, `/comments`, `/health` |

*(Also served directly: `/api/v1/images/*`, `/images/*`, `/api/v1/audio/*`, `/audio/*`, `/api/media/*`, `/docs`, `/openapi.json`.)*

---

### 3.2 Video Upload → Transcode (AES-128 HLS) → Playback Flow

```mermaid
sequenceDiagram
    autonumber
    actor Staff as Admin / Content Staff
    participant Web as Web Admin (/admin/media)
    participant Core as core-api
    participant S3 as S3 / MinIO
    participant Redis as Redis (BullMQ)
    participant Worker as transcoder-worker
    participant DB as PostgreSQL
    actor Student as Student (Web / Flutter)

    Staff->>Web: Upload raw MP4 lesson video
    Web->>Core: POST /api/v1/media/upload-url
    Core->>DB: Create MediaAsset (status: DRAFT / UPLOADING)
    Core-->>Web: Presigned PUT URL scoped to {userId}/
    Web->>S3: PUT raw MP4 directly to S3
    Web->>Core: PATCH /api/v1/media/assets/:id/transcode
    Core->>DB: Update status → QUEUED
    Core->>Redis: Enqueue job in "video-transcoding-queue"

    Redis->>Worker: Deliver transcoding job
    Worker->>DB: Update status → PROCESSING
    Worker->>S3: Download raw MP4
    Worker->>Worker: FFmpeg multi-bitrate (1080p, 720p, 480p, 360p)<br/>+ AES-128 encrypt .ts segments + master.m3u8
    Worker->>S3: Upload HLS playlist & encrypted segments
    Worker->>DB: Store MediaKey + Update status → READY (or FAILED)

    Student->>Core: GET /api/v1/lessons/:id/stream
    Core-->>Student: Signed HLS master.m3u8 URL + last playbackPosition
    Student->>S3: Fetch master.m3u8 & .ts segments (via /api/media/*)
    Student->>Core: GET /api/v1/media/key/:id (authorized AES-128 key)
    Student->>Student: Decrypt & play (Hls.js / Flutter video player)
```

---

### 3.3 AI Service Flow (RAG Stream, 4-Stage Blog Pipeline, Biome Agent)

Synchronous endpoints ([main.ts](file:///home/antigravity/ARUSH221617/jahat/server/ai-service/src/main.ts#L17-L22)):
- `GET /ai/v1/health`, `/ready`, `/live`
- `POST /ai/v1/chat/stream` (SSE tutor + interactive artifacts)
- `POST /ai/v1/quiz/generate` (MCQ generation from lesson transcript)
- `POST /ai/v1/exam/analyze` (weakness tags & remedial advice)
- `POST /ai/v1/audio/tts`, `POST /ai/v1/audio/stt`
- `POST /ai/v1/biome-agent/generate`, `/edit`, `/validate`, `/save`

Asynchronous BullMQ queues ([workers/index.ts](file:///home/antigravity/ARUSH221617/jahat/server/ai-service/src/workers/index.ts#L30-L34)): `ai.tutor`, `ai.quiz`, `ai.exam`, `ai.embedding`, `ai.blog` (all configured with 3 attempts and exponential backoff starting at 2s).

```mermaid
flowchart LR
    subgraph BlogPipeline["ai.blog Worker (4-Stage + Quality Gate)"]
        S1["Stage 1: Topic Discovery<br/>(title, slug, keyword, angle)"]
        S2["Stage 2: Deep Research<br/>(pgvector RAG top-5 + facts/FAQs)"]
        S3["Stage 3: Outline Architecture<br/>(1500+ word section structure)"]
        S4["Stage 4: Long-Form Drafting<br/>(Markdown + examples + callouts)"]
        QG["Quality Gate<br/>(structural, SEO 0-100, fact-check,<br/>safety → APPROVE/REVISE/REJECT)"]
        Push["POST core-api<br/>/api/v1/posts/internal/draft<br/>(X-Internal-Service-Key)"]
        S1 --> S2 --> S3 --> S4 --> QG --> Push
    end

    subgraph TutorRAG["Realtime AI Tutor (/ai/v1/chat/stream)"]
        Q["Student Prompt"] --> Emb["Embed Query"]
        Emb --> Vec["pgvector Cosine Search<br/>(TranscriptChunk)"]
        Vec --> LLM["LLM Fallback Manager<br/>(OpenRouter/OpenAI/Gemini)"]
        LLM --> SSE["SSE Stream + Artifact Events"]
    end
```

---

### 3.4 Offline-First Mobile Sync Flow (`apps/jahat_app`)

```mermaid
sequenceDiagram
    autonumber
    actor Student as Student
    participant App as Flutter UI
    participant DB as Local SQLite (sqflite / FFI)
    participant Worker as SyncWorker
    participant Core as core-api (/api/v1/sync)

    Student->>App: Complete lesson / answer quiz / record progress offline
    App->>DB: Persist local state (Pending) + insert outbox delta
    Note over App,DB: Seamless offline learning continues (incl. downloaded videos & TinyASR)

    loop On Network Reconnect / Trigger
        Worker->>DB: Read queued deltas from outbox
        Worker->>Core: POST /api/v1/sync/batch
        Core->>Core: Resolve conflicts & commit to PostgreSQL
        Core-->>Worker: Return success + upstream server deltas
        Worker->>DB: Clear acknowledged outbox & apply server state
        Worker->>App: Update sync status indicator (Online / Synced)
    end
```

---

### 3.5 Scheduled Cron Automation (`apps/web/src/app/api/cron/*`)

- `cleanup`: Periodic cleanup of expired/orphaned temporary data.
- `content-refresh`: Refreshes stale published/AI-tracked blog content metrics.
- `daily-publisher`: Publishes scheduled posts (`ScheduledPost`).
- `reconcile-payments`: Reconciles pending/stuck Zarinpal orders.
- `weekly-planner`: Triggers automated weekly blog/content planning jobs.

---

## 4. UI/UX Flow

### 4.1 Web Navigation Architecture (`apps/web/src/app`)

```mermaid
flowchart TD
    Root["Web Portal (RTL Persian, OKLCH Theme)"]

    subgraph Public["(default) & (blog)"]
        Home["/ (Landing)"]
        Courses["/courses & /courses/[id]"]
        Products["/products & /products/[id]"]
        Watch["/watch/[videoId]"]
        Blog["/blog & /blog/[slug]"]
        About["/about"]
        Cert["/certificate/[id]"]
        Cart["/cart → /cart/checkout → /payment/verify → /cart/complete | /cart/error"]
    end

    subgraph Auth["(auth)"]
        Login["/login (OTP)"]
        Register["/register"]
    end

    subgraph StudentWeb["(dashboard) & (learn)"]
        Dash["/dashboard"]
        MyCourses["/dashboard/courses"]
        Learn["/dashboard/learn (LMS Player)"]
        Orders["/dashboard/orders"]
        Certs["/dashboard/certificates"]
        Notifs["/dashboard/notifications"]
        Devices["/dashboard/devices"]
        Settings["/dashboard/settings"]
    end

    subgraph AdminWeb["(admin) — One UI 6.x Cockpit"]
        AdminHome["/admin"]
        Curriculum["/admin/courses, /lessons, /grades, /roadmaps, /books, /podcasts, /content-categories"]
        Assessment["/admin/exams, /exams/submissions, /achievements"]
        Editorial["/admin/blog, /blog/actions, /blog/intelligence, /media, /media/approvals, /media/encoding, /media/requests"]
        Commerce["/admin/products, /coupons, /transactions, /testimonials, /contacts, /notifications"]
        AIOps["/admin/ai, /ai/agent, /ai/runs, /planner, /presets, /memory"]
        SysAdmin["/admin/settings, /settings/rbac, /roles, /models, /mcp, /backups"]
    end

    subgraph AgentWeb["(agent) — ADMIN & AGENT only"]
        AgentChat["/chat (Split-Screen Artifacts)"]
    end

    Root --> Public
    Root --> Auth
    Auth --> StudentWeb
    Auth --> AdminWeb
    Auth --> AgentWeb
    Public --> Cart
    Cart --> Auth
```

---

### 4.2 Flutter Mobile & Desktop Navigation Flow (`apps/jahat_app`)

Source: [app_routes.dart](file:///home/antigravity/ARUSH221617/jahat/apps/jahat_app/lib/config/routes/app_routes.dart).

```mermaid
flowchart TD
    Welcome["/ (WelcomePage)"] --> Login["/login (OTP)"]
    Login --> Dashboard["/dashboard (Gamification & Pet)"]

    Dashboard --> Roadmap["/roadmap & /roadmap/:courseId<br/>(Living World Stepping Stones)"]
    Dashboard --> Exams["/exams"]
    Dashboard --> ChatList["/chat → /chat/:roomId"]
    Dashboard --> GamHub["/gamification/pet (Pet Sanctuary)<br/>/gamification/leaderboard"]
    Dashboard --> Reports["/reports"]
    Dashboard --> Remedial["/remedial & /remedial/:submissionId"]
    Dashboard --> Profile["/profile → /profile/edit"]
    Dashboard --> Settings["/settings | /settings/chat | /settings/ai | /settings/developer/*"]
    Dashboard --> Downloads["/downloads"]
    Dashboard --> Notifs["/notifications"]

    Roadmap --> Player["/player/:lessonId<br/>(HLS, Chapters, In-Video Quiz, Notes)"]
    Roadmap --> Boss["/exam/boss/:examId<br/>(Dark Arena Mood)"]
    Exams --> ExamDetail["/exam/:examId"]
    ExamDetail --> Result["/exam/result/:submissionId"]
    Boss --> Result
    Result --> Remedial

    Dashboard --> VoiceChat["/voice-chat (AI Voice)"]
    Dashboard -.-> VoiceOverlay["/voice-overlay (Background Pet Trigger)"]
```

---

### 4.3 Core UX Standards & Design Rules

1. **Three Mood Themes (`JahatMoodTheme`):**
   - `study`: Editorial Paper light canvas (`#F8FDFE`) for reading, chat, and reports.
   - `arena`: Dark ocean canvas (`#01070B`) with neon accents for video player, timed exams, and Boss Battles.
   - `world`: Dynamic atmospheric gradients for Pet Sanctuary and Living World Skill Tree.
2. **Strict RTL / LTR Exceptions:**
   - Entire app/web defaults to `dir="rtl"` / `Directionality.rtl` with Persian numerals (`IRANSansWeb FaNum`, `IRANYekan`).
   - **Never mirror** video player controls or Seekbar (always left-to-right).
   - **Always isolate** KaTeX math formulas and English code snippets with `<bdi>` or `Directionality(textDirection: TextDirection.ltr)`.
3. **4-State Zero-Mock Policy (Mandatory on Every Screen):**
   - **Loading:** Layout-matched shimmer skeleton (`LoadingState.*` / `JahatSkeleton`). Bare full-screen `CircularProgressIndicator()` is forbidden.
   - **Empty:** Native illustration + encouraging Persian copy + primary CTA.
   - **Error:** Clear human-readable message + support code + Retry button.
   - **Offline:** Amber offline badge + local SQLite cached data fallback.
4. **LMS Player Ergonomics:**
   - Desktop: 2-column split (RTL right syllabus sidebar 320–380px; left 16:9 HLS player, cinema mode, timestamped notes, Q&A).
   - Mobile: Video pinned in top third (16:9), syllabus in modal bottom sheet, sticky thumb-zone bottom bar with `safe-area-inset-bottom`.
   - Auto-advance: 10-second cancellable countdown (`Escape` or Cancel button) after video completion.
5. **Accessibility (WCAG 2.2 AA):** Minimum `4.5:1` text contrast, `48×48 px` touch targets with `8 px` spacing, full keyboard navigation, and Persian `aria-valuetext` on seekbar sliders.
6. **Mascot (`جهت‌یار`) Anti-Patterns:** No confetti on trivial actions, no server error messages spoken by the mascot, gold reserved strictly for real rewards/XP/stars.

---

## 5. Customer Flow

End-to-end journey from prospective visitor to retained, mastering learner:

```mermaid
flowchart TD
    subgraph A["1. Acquisition & Discovery"]
        A1["Search / Social / Referral"] --> A2["Landing (/) or SEO Blog (/blog/[slug])"]
        A2 --> A3["Browse Courses by Grade (/courses)"]
        A3 --> A4["Course Detail & Free HLS Preview (/courses/[id])"]
    end

    subgraph B["2. Conversion & Provisioning"]
        A4 --> B1["Add to Cart (/cart) & Optional Coupon (/api/coupons/validate)"]
        B1 --> B2{"Authenticated?"}
        B2 -->|No| B3["Phone OTP Auth (/login → /api/v1/auth/send-otp & verify-otp)"]
        B3 --> B4["POST /api/v1/orders/checkout"]
        B2 -->|Yes| B4
        B4 --> B5["Zarinpal Payment Gateway"]
        B5 --> B6{"Callback Status"}
        B6 -->|Failed / Pending| B7["/cart/error or Cron reconcile-payments"]
        B6 -->|OK| B8["POST /api/v1/orders/verify<br/>Order=PAID + Provision Course Access"]
    end

    subgraph C["3. Activation & 5-Step Pedagogical Cycle"]
        B8 --> C1["Welcome & Dashboard (/dashboard/learn or App /roadmap)"]
        C1 --> C2["1. Concept Discovery<br/>(HLS Video + Resume Timestamp)"]
        C2 --> C3["2. Guided Practice<br/>(In-Video Quizzes + Timestamped Notes)"]
        C3 --> C4["3. Consolidation<br/>(Mini Exam / Chapter Exam → 1–3 Stars)"]
        C4 --> C5["4. Spaced Review & Remedial<br/>(AI Weakness Cards → Exact Video Timestamps)"]
        C5 --> C6["5. Mastery & Boss Battle<br/>(Timed Boss Fight → XP, Gems, Pet Evolution)"]
    end

    subgraph D["4. Retention & Support"]
        C6 --> D1["Daily Streak 🔥 & Weekly Leaderboard"]
        C6 --> D2["Achievements & Pet Sanctuary"]
        C6 --> D3["Certificate Issued (/certificate/[id])"]
        C5 --> D4["AI Tutor Chat / Voice & Mentor Support (/chat, Telegram)"]
        D1 --> D5["Push / In-App Notifications & Offline Downloads"]
    end
```

### Customer Lifecycle Stages

| Stage | Key Touchpoints | Backend Backing | Success Metric / Outcome |
| :--- | :--- | :--- | :--- |
| **Discovery** | `/`, `/blog/[slug]`, `/courses`, `/watch/[videoId]` | `GET /api/v1/posts`, `/api/courses`, free lesson previews | Visitor views course detail & previews |
| **Checkout** | `/cart`, `/cart/checkout`, `/login`, `/payment/verify` | `/api/coupons/validate`, `/api/v1/auth/*`, `/api/v1/orders/checkout`, `/verify` | Paid order & active enrollment |
| **Activation** | `/dashboard/learn`, `/roadmap`, `/player/:lessonId` | `/api/v1/roadmaps`, `/lessons/:id/stream`, `/progress/ping` | First lesson completed (90%+ or manual mark) |
| **Engagement** | In-video quizzes, `/exams`, `/exam/boss/:examId`, `/gamification/*` | `/api/v1/exams/*`, `/api/v1/gamification/*` | Boss defeated, stars/XP/gems earned, streak maintained |
| **Recovery** | `/remedial`, AI Tutor `/ai/v1/chat/stream`, Support `/chat` | `/api/v1/remedial/*`, `ai-service` RAG, `chat` module | Weakness remediated & quiz/exam passed |
| **Advocacy** | `/certificate/[id]`, `/dashboard/notifications`, Testimonials | `/api/user/certificates`, `/api/testimonials` | Certified completion & repeat/referral purchase |

---

## 6. Cross-Cutting Guardrails & Notable Codebase Notes

1. **Transcoder Queue Name Alignment:** The live queue name in [transcoder-worker/src/index.ts](file:///home/antigravity/ARUSH221617/jahat/server/transcoder-worker/src/index.ts#L17) is **`video-transcoding-queue`** (older docs in `docs/architecture.md` referred to `video.transcode`).
2. **`AGENT` Role Scope:** In [permissions.ts](file:///home/antigravity/ARUSH221617/jahat/server/core-api/src/lib/permissions.ts#L174-L214), `AGENT` holds several backend permissions (`planner.*`, `backups.view/create/drill`, `media.viewAll`), while in the web edge proxy ([proxy.ts](file:///home/antigravity/ARUSH221617/jahat/apps/web/src/proxy.ts#L113-L119)) `AGENT` is strictly blocked from `/admin` and `/api/admin/*` and routed solely to `/chat`.
3. **Redis Socket Safety:** All Redis clients attach explicit `.on('error', ...)` listeners to prevent unhandled crashes.
4. **S3 Isolation:** All non-admin media uploads are isolated under `${userId}/`, and destructive/edit actions route through `MediaAction` unless `media.deleteDirect`/`media.editDirect` is granted.
5. **Exam Integrity:** `ExamExitEvent` ([schema.prisma](file:///home/antigravity/ARUSH221617/jahat/server/core-api/prisma/schema.prisma#L1096)) and `POST /api/v1/exams/:id/exit-events` track focus/exit events during exams.
6. **Admin Proxy Registration:** Every new `/admin/*` page and `/api/admin/*` route must be registered in [proxy.ts](file:///home/antigravity/ARUSH221617/jahat/apps/web/src/proxy.ts) inside `isRouteAllowed()`.
