# Jahat Platform Architecture & Monorepo Structure

This document details the authoritative workspace layout, service topology, package boundaries, data flows, and runtime dependencies for the Jahat Educational Platform.

---

## 1. High-Level Workspace Layout

Jahat is configured as a `pnpm` (v10.x) workspace orchestrated via `Turborepo` (v2.x).

```
jahat/
├── apps/
│   ├── web/                     # Next.js 16 (React 19) App Router web portal, SSR & UI
│   └── jahat_app/               # Flutter 3.x / Dart 3.6 mobile client (Android/Web/Windows)
├── server/
│   ├── core-api/                # Fastify 5 REST API (Authoritative DB master & business logic)
│   ├── ai-service/              # Fastify 5 + BullMQ workers (RAG, LLMs & blog generation)
│   └── transcoder-worker/       # BullMQ worker for HLS video encoding (FFmpeg + S3)
├── packages/
│   ├── api-contracts/           # OpenAPI 3.0 specs & typed client codegen
│   ├── shared-types/            # Shared domain DTOs, enums, and interfaces
│   └── config/                  # Shared tooling configurations (ESLint, TSConfig)
├── db/                          # Database seed scripts (seed.ts) and migration backups
├── docs/                        # Architecture documentation, PRDs, and specifications
│   ├── specs/                   # System guidelines, flows, and API standards
│   └── design.md                # Unified design system & UI/UX handbook
├── specs/                       # Spec-Kit feature specifications (001-jahat-platform, ...)
├── pgdata/                      # PostgreSQL persistent database cluster files
└── pgdb/                        # Secondary database mount / backup volume
```

---

## 2. Monorepo Apps & Services Breakdown

### 2.1 Web Application (`apps/web/`)
- **Framework**: Next.js 16 (React 19, TypeScript strict mode).
- **Styling**: Tailwind CSS v4 using OKLCH color definitions and Radix UI / shadcn/ui primitives.
- **Route Groups**:
  - `(default)`: Public marketing portal, course catalog, about, dynamic blog.
  - `(dashboard)`: Student learning interface (`/dashboard/learn`), course player, quizzes.
  - `(admin)`: Management cockpit (`/admin`), visual roadmap builder, grading studio.
  - `(agent)`: Side-by-side interactive AI chat & artifact sandbox (`/chat`).
  - `(auth)`: OTP verification, credentials login, session callbacks.
- **Client Strategy**: Transitions from monolith to lightweight consumer of `core-api` and `ai-service` via `@jahat/api-contracts`.

### 2.2 Mobile Application (`apps/jahat_app/`)
- **Framework**: Flutter 3.x with Dart 3.6.
- **Architecture**: Clean Architecture with Presentation (Widgets + `flutter_hooks`), State (`hooks_riverpod`), and Local Persistence (SQLite DAOs via `sqflite_common_ffi`).
- **Pillars**:
  - **Living World Arcade**: Vertical Duolingo-style roadmap, mascot companion, boss battles, skill trees.
  - **Offline-First Synchronization**: Local change queuing with batch sync to `POST /api/v1/sync/batch`.
  - **Strict Zero-Mock Mandate**: Every screen implements Loading, Empty, Error, and Offline states.

### 2.3 Core API Service (`server/core-api/`)
- **Runtime**: Fastify 5 on Node.js (Pure ESM). Port: `3001`.
- **Database Master**: Single source of truth for PostgreSQL 16 schema (`server/core-api/prisma/schema.prisma`).
- **Modules**:
  - `auth`: Phone OTP (Melipayamak/Bale), JWT tokens, session lifecycle.
  - `courses` & `lessons`: Curriculum hierarchies, syllabus ordering, enrollment verification.
  - `roadmaps`: Graph nodes, prerequisite validation, and cycle detection.
  - `exams` & `submissions`: Questions, auto-grading, and teacher evaluation cockpit.
  - `gamification`: XP, streaks, gems, boss battle registry, and skill trees.
  - `media`: User-scoped S3 asset isolation and approval workflows (`MediaAction`).
  - `sync`: Batch delta synchronization for mobile clients.

### 2.4 AI Service (`server/ai-service/`)
- **Runtime**: Fastify 5 + BullMQ Workers. Port: `3002`.
- **Queues**:
  1. `ai.tutor`: Real-time streaming tutor and artifact generation.
  2. `ai.quiz`: Automated question generation from lesson transcripts.
  3. `ai.exam`: Diagnostic analysis and exam generation.
  4. `ai.embedding`: Chunk vectorization and semantic index updates in `pgvector`.
  5. `ai.blog`: 4-stage autonomous blog generation pipeline.
- **Data Access**: Direct read access to PostgreSQL `pgvector` for RAG retrieval; mutates core entities via `X-Internal-Service-Key` API calls back to `core-api`.

### 2.5 Transcoder Worker (`server/transcoder-worker/`)
- **Runtime**: Node.js worker consuming `video.transcode` BullMQ queue.
- **Responsibilities**: Downloads raw MP4 uploads from S3/Vercel Blob, executes FFmpeg to generate multi-bitrate HLS streams (`.m3u8` playlists and `.ts` chunks), uploads to S3, and updates `VideoAsset` records in PostgreSQL.

### 2.6 Shared Packages (`packages/`)
- **`packages/api-contracts`**: Authoritative OpenAPI 3.0 specification (`openapi.json`) and generated TypeScript client SDK (`CoreApiClient`).
- **`packages/shared-types`**: Shared domain interfaces, DTOs, and cross-tier enums.
- **`packages/config`**: Unified linting, build, and TypeScript configurations.

---

## 3. Inter-Service Communication Topology

```mermaid
flowchart TD
    ClientWeb[Web Application - apps/web]
    ClientMobile[Mobile App - apps/jahat_app]
    CoreAPI[Core API Service - server/core-api]
    AIService[AI Service - server/ai-service]
    Transcoder[Transcoder Worker - server/transcoder-worker]
    Postgres[(PostgreSQL 16 + pgvector)]
    Redis[(Redis 7.x Queues & PubSub)]
    S3Storage[(S3 / Blob Storage)]

    ClientWeb -->|HTTP / API Client| CoreAPI
    ClientWeb -->|Direct SSE Stream| AIService
    ClientMobile -->|REST / Dio| CoreAPI
    ClientMobile -->|REST / SSE| AIService

    CoreAPI -->|Prisma Master| Postgres
    CoreAPI -->|Enqueue Jobs| Redis
    CoreAPI -->|Presigned URLs| S3Storage

    Redis -->|ai.* Queues| AIService
    Redis -->|video.transcode Queue| Transcoder

    AIService -->|pgvector Semantic Search| Postgres
    AIService -->|Push Draft Actions| CoreAPI

    Transcoder -->|Fetch Raw / Push HLS| S3Storage
    Transcoder -->|Update Status| CoreAPI
```

---

## 4. Environment & Port Allocations

| Service / Component | Default Port | Internal Protocol | Authoritative Source |
| :--- | :--- | :--- | :--- |
| `apps/web` | `3000` | HTTP / SSE | Client UI & NextAuth |
| `server/core-api` | `3001` | HTTP / REST | Master DB & Business Logic |
| `server/ai-service` | `3002` | HTTP / SSE / BullMQ | AI Workers & RAG |
| `PostgreSQL` | `5432` | TCP (SQL) | Relational + pgvector Data |
| `Redis` | `6379` | TCP (RESP) | BullMQ Queues & Pub/Sub |
| `Swagger / OpenAPI` | `3001/docs` | OpenAPI 3.0 | `packages/api-contracts` |

When the AI decides to create or edit documents:
1.  The LLM issues a tool call: `createDocument` or `updateDocument` with details (title, type, content).
2.  The frontend receives the tool invocation from the streaming event and transitions the layout into a split screen.
3.  The **Artifact** component ([artifact.tsx](file:///D:/arush/jahat/src/components/agent/artifact.tsx)) handles content rendering (e.g., Markdown preview, interactive CSV spreadsheet, or CodeMirror editor for code snippets).
4.  Optionally, the AI calls `requestSuggestions` to present inline improvements which are stored and resolved in the database via the `Suggestion` schema.
