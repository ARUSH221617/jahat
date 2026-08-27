# Product Requirements Document (PRD)
# Jahat Backend & AI Service Modularization

**Project:** Jahat  
**Document Type:** Architecture & Implementation PRD  
**Status:** Proposed  
**Version:** 1.0  
**Primary Goal:** Extract backend/API and AI responsibilities from the existing Next.js application into dedicated services without changing the existing product behavior.

---

# 1. Executive Summary

## 1.1 Current Architecture

The current Jahat project is implemented primarily inside a single Next.js application.

The Next.js project currently handles multiple responsibilities:

- Website UI
- Server Components
- Client Components
- SSR
- SEO
- API endpoints
- Server Actions
- Database access
- Prisma ORM
- Authentication
- User/business logic
- Media operations
- AI requests
- AI orchestration
- AI content generation
- Automatic blog generation
- Background processing

Conceptually:

```text
Current Jahat

┌───────────────────────────────────────────────┐
│                  Next.js                      │
│                                               │
│  Frontend                                     │
│  SSR                                          │
│  SEO                                          │
│  API                                          │
│  Server Actions                               │
│  Prisma                                       │
│  Authentication                               │
│  Business Logic                               │
│  Media                                        │
│  AI                                           │
│  RAG                                          │
│  Blog Generation                              │
│  Background Jobs                              │
│                                               │
└──────────────────────┬────────────────────────┘
                       │
                       ▼
                  PostgreSQL
```

This architecture has become difficult to maintain because unrelated responsibilities are coupled to the same runtime and codebase.

---

# 2. Problem Statement

The current architecture creates several problems.

## 2.1 Large and Slow Development Environment

A developer changing an AI workflow may need to work inside the same project that contains:

- frontend components
- database models
- API routes
- authentication
- server actions
- AI logic

This increases cognitive and development overhead.

---

## 2.2 Difficult Debugging

When a request fails, the failure may originate from:

```text
Browser
 ↓
Next.js Server Component
 ↓
Server Action
 ↓
Prisma
 ↓
AI logic
 ↓
External AI provider
```

The boundaries between responsibilities are unclear.

---

## 2.3 AI Workloads Affect the Web Application

AI workloads can be computationally expensive and/or long-running.

Examples:

- RAG retrieval
- embedding generation
- quiz generation
- exam analysis
- blog research
- article generation
- SEO analysis
- content validation

These workloads should not compete directly with the website runtime.

---

## 2.4 Database Coupling

The frontend currently has access to Prisma/database functionality.

This creates strong coupling between:

```text
UI
 ↓
Database schema
```

Instead, the desired architecture is:

```text
UI
 ↓
API
 ↓
Database
```

The database should belong to the backend service.

---

# 3. Product Vision

Transform Jahat into a modular monorepo consisting of independently developed and executed applications.

## Target Architecture

```text
                         Internet
                            │
                            ▼
                    ┌──────────────┐
                    │   Next.js    │
                    │     Web      │
                    │              │
                    │ UI / SSR/SEO │
                    └──────┬───────┘
                           │
                           │ HTTP
                           ▼
                  ┌──────────────────┐
                  │     Core API     │
                  │                  │
                  │ Business Logic   │
                  │ Authentication   │
                  │ Database         │
                  │ Media            │
                  └────────┬─────────┘
                           │
                    ┌──────┴───────┐
                    │              │
                    ▼              ▼
               PostgreSQL       Redis
                                   │
                                   ▼
                           ┌─────────────────┐
                           │   AI Service    │
                           │                 │
                           │ AI API          │
                           │ RAG             │
                           │ AI Workers      │
                           │ Quiz Engine     │
                           │ Tutor           │
                           │ Blog AI         │
                           └─────────────────┘
```

---

# 4. Architectural Principles

The implementation MUST follow these principles.

## 4.1 Single Responsibility

Each application must have a clearly defined responsibility.

### Web

Responsible for:

- UI
- SSR
- SEO
- routing
- browser interaction
- presentation
- frontend state

### Core API

Responsible for:

- authentication
- authorization
- business logic
- database
- domain entities
- transactions
- media orchestration
- API contracts

### AI Service

Responsible for:

- AI orchestration
- LLM interaction
- RAG
- embeddings
- AI tutor
- quiz generation
- exam analysis
- blog generation
- AI workers
- AI evaluation

---

# 5. Target Repository Structure

The existing Next.js application should be reorganized into the following structure. By standardizing `ai-service` on Node.js and TypeScript, BullMQ queue producers (`core-api`) and consumers (`ai-service`) run natively on the same runtime without cross-language serialization layers.

```text
Jahat/
│
├── apps/
│   │
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   ├── components/
│       │   ├── features/
│       │   ├── hooks/
│       │   ├── lib/
│       │   │   ├── api/
│       │   │   ├── auth/
│       │   │   └── utils/
│       │   └── styles/
│       │
│       ├── public/
│       ├── package.json
│       ├── next.config.ts
│       └── Dockerfile
│
├── server/
│   │
│   ├── core-api/
│   │   │
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── config/
│   │   │   ├── common/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── users/
│   │   │   │   ├── roles/
│   │   │   │   ├── courses/
│   │   │   │   ├── chapters/
│   │   │   │   ├── exams/
│   │   │   │   ├── progress/
│   │   │   │   ├── media/
│   │   │   │   ├── posts/
│   │   │   │   ├── comments/
│   │   │   │   ├── analytics/
│   │   │   │   ├── settings/
│   │   │   │   └── health/
│   │   │   │
│   │   │   ├── database/
│   │   │   ├── events/
│   │   │   ├── queues/
│   │   │   └── main.ts
│   │   │
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/
│   │   │   └── seed.ts
│   │   │
│   │   ├── tests/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── Dockerfile
│   │
│   └── ai-service/            # Node.js + TypeScript AI Service
│       │
│       ├── src/
│       │   │
│       │   ├── api/           # HTTP controllers (Chat, Quiz, Exam, RAG, Blog)
│       │   │   ├── chat/
│       │   │   ├── quiz/
│       │   │   ├── exam/
│       │   │   ├── rag/
│       │   │   ├── blog/
│       │   │   └── health/
│       │   │
│       │   ├── workers/       # Native BullMQ consumers (Tutor, Quiz, Embeddings)
│       │   │   ├── tutor/
│       │   │   ├── quiz/
│       │   │   ├── exam/
│       │   │   ├── embeddings/
│       │   │   └── blog/
│       │   │
│       │   ├── pipelines/     # LangChain TS / LlamaIndex TS orchestration pipelines
│       │   │   ├── tutor/
│       │   │   ├── rag/
│       │   │   ├── quiz/
│       │   │   ├── exam/
│       │   │   └── blog/
│       │   │
│       │   ├── providers/     # Multi-LLM provider abstraction & fallbacks
│       │   │   ├── llm/
│       │   │   ├── embeddings/
│       │   │   └── search/
│       │   │
│       │   ├── prompts/       # Prompt templates and versioning
│       │   ├── schemas/       # Zod response validation schemas
│       │   ├── config/
│       │   ├── queues/
│       │   └── main.ts        # Node.js entry point
│       │
│       ├── tests/
│       ├── package.json
│       ├── tsconfig.json
│       └── Dockerfile
│
├── packages/
│   ├── api-contracts/         # Generated OpenAPI client SDKs
│   ├── shared-types/          # Shared DTOs and Zod schemas
│   └── config/                # ESLint, Prettier, and TS configurations
│
├── infrastructure/
│   ├── docker/
│   ├── nginx/
│   └── scripts/
│
├── pnpm-workspace.yaml        # Monorepo orchestration managed via Turborepo
├── turbo.json                 # Build, test, and typecheck caching pipeline
├── docker-compose.yml         # Dev environment (PostgreSQL + pgvector, Redis)
├── package.json
└── README.md
```

---

# 6. Service 1 — Web Application

## 6.1 Responsibility

The Next.js application becomes the presentation layer.

It must NOT contain core business logic or direct database access.

---

## 6.2 Responsibilities

The web application is responsible for:

- pages
- layouts
- components
- forms
- SSR
- SEO
- metadata
- client state
- UI validation
- browser APIs
- API client
- frontend caching
- user-facing error handling

---

## 6.3 Explicitly Forbidden

The web application MUST NOT:

- import Prisma
- connect directly to PostgreSQL
- execute database queries
- contain core business rules
- execute long-running AI workflows
- run blog generation
- access Redis directly
- access BullMQ directly
- contain AI provider credentials
- contain database credentials

The browser-facing application must communicate with backend functionality through APIs.

Next.js documents the BFF pattern for this kind of architecture and specifically warns that public backend endpoints require authentication/authorization, input validation, rate limiting, timeouts, and careful handling of sensitive data.

---

## 6.4 SSR Auth Proxying (`apps/web` → `core-api`)

- **Token Forwarding:** Next.js Server Components and Route Handlers capture incoming client session cookies or HTTP `Authorization` headers and attach them as `Bearer` tokens to internal HTTP requests made to `core-api`.
- **Context Preservation:** Server Components maintain `X-Forwarded-For`, client IP, and trace IDs (`X-Request-ID`) across backend fetches.

---

# 7. Service 2 — Core API

## 7.1 Purpose

`server/core-api` becomes the authoritative backend for Jahat.

It owns the application's business data and business rules.

---

# 8. Core API Technology

Recommended initial stack:

```text
Node.js
TypeScript
Fastify
Prisma
PostgreSQL
Redis
Zod
OpenAPI
JWT/session authentication
```

NestJS may be used instead of Fastify if the project benefits from its opinionated module/dependency-injection structure.

The important requirement is not the framework.

The important requirement is that the API becomes an independent process.

---

# 9. Core API Responsibilities

The Core API owns:

### Authentication

- login
- logout
- OTP
- password authentication
- OAuth
- access tokens
- refresh tokens
- token rotation
- session management

### Authorization

- roles
- permissions
- resource ownership
- admin authorization
- service authorization

### Users

- profiles
- preferences
- student information
- account state

### Courses

- courses
- chapters
- lessons
- course structure
- enrollment
- progress

### Exams

- exams
- questions
- answers
- submissions
- scoring
- results
- exam analytics

### Content

- posts
- categories
- tags
- authors
- SEO metadata
- publishing state

### Media

- upload sessions
- signed URLs
- object storage
- metadata
- deletion
- access control

### Analytics

- learning progress
- usage
- events
- activity

---

# 10. Database Ownership

PostgreSQL belongs exclusively to Core API.

```text
                   PostgreSQL
                       ▲
                       │
                  Core API
                       ▲
                       │
                     Web
```

Neither:

```text
apps/web
server/ai-service
```

should directly query PostgreSQL.

The AI service must request required business data through Core API contracts or explicitly approved internal data-access mechanisms.

---

# 11. Prisma Ownership

Prisma MUST exist only inside:

```text
server/core-api/prisma/
```

The web application must not contain:

```text
@prisma/client
```

The AI service must not depend on Prisma.

This establishes a clean database ownership boundary.

---

# 12. Database Migration Strategy

Database migrations are owned by Core API.

Development:

```text
schema change
    ↓
prisma migrate dev
    ↓
test
```

Production/staging:

```text
CI/CD
  ↓
migration validation
  ↓
prisma migrate deploy
  ↓
application deployment
```

Prisma documents `migrate deploy` specifically for applying pending migrations in staging/production.

Migrations MUST NOT execute automatically every time an API container starts.

---

# 13. API Versioning

All public API endpoints must use explicit versioning.

```text
/api/v1/...
```

Example:

```text
GET    /api/v1/users/me
GET    /api/v1/courses
GET    /api/v1/courses/:id
POST   /api/v1/exams/:id/submit
GET    /api/v1/posts
POST   /api/v1/posts
```

Future breaking changes can become:

```text
/api/v2/...
```

---

# 14. API Contract & Automated Client Generation

The Core API must provide an OpenAPI specification.

```text
Core API
    ↓ (openapi.json generation)
OpenAPI Specification
    ↓ (Orval / openapi-typescript)
Typed SDK (@jahat/api-contracts)
    ↓
Next.js (apps/web)
```

- **Pipeline Integration:** `core-api` automatically generates `openapi.json` upon build.
- **Typed SDK:** Use Orval or `openapi-typescript` inside `packages/api-contracts` to generate fully typed fetch / React Query hooks.
- `apps/web` imports these SDKs to eliminate manual API type and DTO duplication.

---

# 15. Domain Modules

Core API should be modular internally.

```text
modules/
├── auth/
├── users/
├── roles/
├── courses/
├── chapters/
├── exams/
├── progress/
├── media/
├── posts/
├── analytics/
└── settings/
```

Each module should contain its own:

```text
controller
service
repository
schema
DTO
tests
```

Business logic must not be placed inside route handlers.

---

# 16. Core API Layering

Recommended:

```text
HTTP Controller
      ↓
Application Service
      ↓
Domain Logic
      ↓
Repository
      ↓
Prisma
      ↓
PostgreSQL
```

Avoid:

```text
HTTP Controller
      ↓
Prisma query
```

for complex business operations.

---

# 17. Service 3 — AI Service

## 17.1 Purpose

`server/ai-service` becomes the complete AI platform for Jahat.

It owns all AI-specific functionality.

This includes both:

1. interactive AI
2. asynchronous AI
3. automatic blog generation

---

# 18. AI Service Responsibilities

The AI service owns:

- LLM provider integration & fallback routing
- Circuit breaker resilience
- Prompt management & versioning
- Model routing
- AI tutor
- Streaming responses
- RAG & pgvector retrieval
- Embeddings
- Knowledge graph functionality
- Quiz generation
- Exam analysis
- Content generation
- Automatic blog generation
- SEO AI
- AI evaluation
- AI background jobs
- AI retries & idempotency
- AI observability
- Token quotas & hard cost controls

---

# 19. AI Service Architecture

The AI service should contain two execution layers.

```text
                 AI Service
                     │
          ┌──────────┴──────────┐
          │                     │
          ▼                     ▼
    AI HTTP API            AI Workers
          │                     │
          │                     ├── Tutor
          │                     ├── Quiz
          │                     ├── Exam
          │                     ├── Embeddings
          │                     └── Blog
          │
          ▼
      Streaming
```

The HTTP API handles short-lived interactions.

Workers handle long-running operations.

---

# 20. AI HTTP API

The AI API provides synchronous functionality.

Example:

```text
POST /ai/v1/chat/stream
POST /ai/v1/quiz/generate
POST /ai/v1/exam/analyze
POST /ai/v1/rag/search
GET  /ai/v1/health
```

---

# 21. AI Workers

Workers process asynchronous jobs.

Example queues:

```text
ai.tutor
ai.quiz
ai.exam
ai.embedding
ai.blog.research
ai.blog.write
ai.blog.review
ai.blog.publish
```

BullMQ supports delayed jobs, priorities, retries, scheduling, concurrency and crash recovery, making it suitable for the asynchronous layer.

---

# 22. AI Job Model

Every asynchronous AI operation must have a job identity.

Example:

```json
{
  "jobId": "job_01J...",
  "type": "BLOG_GENERATION",
  "status": "RUNNING",
  "progress": 45
}
```

Supported states:

```text
PENDING
QUEUED
RUNNING
WAITING
COMPLETED
FAILED
CANCELLED
```

For complex workflows:

```text
RESEARCHING
OUTLINING
DRAFTING
REVIEWING
VALIDATING
PUBLISHING
```

---

# 23. AI Job Reliability, Multi-LLM Fallbacks & Circuit Breakers

Every worker and pipeline must be designed for resilience and retries.

### Multi-LLM Provider Fallbacks & Circuit Breakers

- **Fallback Chains:** Configure resilient model routers (e.g., Primary: OpenAI GPT-4o → Secondary: Anthropic Claude 3.5 Sonnet → Tertiary: Local Ollama / DeepSeek).
- **Circuit Breaker:** Implement circuit breakers (e.g., using `cockatiel` or `opossum`) on LLM HTTP clients. If a vendor returns rate limits (`429`) or server errors (`5xx`) above a defined threshold, requests instantly short-circuit to fallback models without waiting for timeouts.

### Job Reliability & Idempotency

Jobs must be idempotent.

For example:

```text
blog:{topicId}:{contentVersion}
```

must not create duplicate content when the same job is retried.

BullMQ explicitly recommends idempotent jobs because retries are fundamental to reliable processing.

Required:

- retry policy
- exponential backoff
- timeout
- maximum attempts
- dead-letter handling
- idempotency key
- structured failure reason

---

# 24. AI Tutor

The AI tutor must support:

```text
User
 ↓
AI API
 ↓
Authentication
 ↓
Conversation context
 ↓
RAG
 ↓
LLM
 ↓
Streaming response
```

The tutor must not directly access the database.

Required context should be obtained through controlled interfaces.

Example:

```text
get_student_context()
get_course()
get_chapter()
search_knowledge()
get_previous_progress()
```

---

# 25. RAG & Vector Search System (pgvector)

RAG and vector storage must be isolated inside the AI architecture while standardizing on PostgreSQL with the `pgvector` extension.

### Vector Search Engine Specification

- **Infrastructure:** Standardize vector storage on the existing PostgreSQL instance using the `pgvector` extension, eliminating secondary vector database overhead.
- **Schema Design:** Store embedding vectors (`vector(1536)`) within PostgreSQL tables owned by `core-api` or a dedicated vector schema.
- **Execution:** Query execution and HNSW indexing are managed via raw Prisma SQL queries (`$queryRaw`) or TypeORM extensions within `core-api` and `ai-service`.

Pipeline:

```text
Document
 ↓
Chunking
 ↓
Embedding
 ↓
PostgreSQL (pgvector)
 ↓
Retriever (HNSW Index / Cosine Distance)
 ↓
Context Ranking
 ↓
Prompt Construction
 ↓
LLM
```

RAG should support:

- course content
- chapter content
- transcripts
- educational documents
- approved knowledge
- blog knowledge

---

# 26. Embedding Pipeline

Embeddings should be asynchronous.

```text
Content Created
      ↓
Event
      ↓
Embedding Queue
      ↓
Chunk
      ↓
Embed
      ↓
PostgreSQL (pgvector)
```

The Core API should not wait for embedding generation.

---

# 27. Automatic Blog AI

Automatic blog generation is part of the AI service.

The complete pipeline:

```text
Scheduler
   ↓
Topic Discovery
   ↓
Research
   ↓
Outline
   ↓
Draft
   ↓
SEO
   ↓
Fact/Quality Review
   ↓
Validation
   ↓
DRAFT
   ↓
Core API
```

---

# 28. Blog AI Stages

## Stage 1 — Topic Discovery

Inputs:

- configured topics
- keywords
- trends
- content gaps
- existing Jahat articles

Output:

```json
{
  "topic": "...",
  "keywords": [],
  "priority": 0.8
}
```

---

## Stage 2 — Research

Collect:

- relevant references
- factual information
- related topics
- semantic keywords

All external content must be treated as untrusted input.

---

## Stage 3 — Outline

Generate:

```text
H1
 ├── H2
 │    ├── H3
 │    └── H3
 └── H2
      └── H3
```

---

## Stage 4 — Draft

Generate Markdown.

Required metadata:

```text
title
slug
description
keywords
readingTime
headings
content
references
```

---

# 29. Blog Quality Gate

Before publishing, validate:

### Structural

- Markdown validity
- required metadata
- heading hierarchy
- slug validity

### SEO

- title length
- description length
- keyword relevance
- internal linking
- readability

### Content

- factual consistency
- duplicate-content detection
- reference validation
- educational relevance

### AI Safety

- prompt injection detection
- malicious instructions
- unsafe content
- hallucination checks

---

# 30. AI Must Not Automatically Publish Trusted Content

The default AI blog flow should be:

```text
AI
 ↓
Generated Article
 ↓
Validation
 ↓
DRAFT
 ↓
Admin Review
 ↓
PUBLISHED
```

AI should not automatically receive unrestricted publication permissions.

If fully automated publishing is later required, it must be explicitly enabled as a separate policy.

---

# 31. Core API ↔ AI Service Communication

Communication should happen through explicit internal APIs.

Example:

```text
Core API
   ↓
POST /internal/ai/jobs/blog
   ↓
AI Service
```

And:

```text
AI Service
   ↓
POST /api/v1/posts
   ↓
Core API
```

Internal service authentication is mandatory.

---

# 32. Internal Service Authorization Middleware

Do not rely only on static `X-Internal-Service-Key` headers as the long-term architecture.

The system must support scoped service credentials enforced via middleware.

- **Scoped Tokens:** Service-to-service communication (`core-api` ↔ `ai-service`) requires RS256-signed JWTs or pre-shared HMAC keys containing explicit scopes (e.g., `scope: ["posts:draft", "courses:read"]`).
- **Validation:** Reject requests missing required internal scope headers at the gateway/middleware level.

Example:

```text
AI Service Token

scope:
    ai:execute
    posts:create:draft
    courses:read
    chapters:read
```

The AI service must not have:

```text
users:delete
roles:manage
database:admin
```

permissions.

---

# 33. Redis / Queue Ownership

Redis is infrastructure shared by the backend and AI processing system.

However, queue ownership must remain explicit.

Example:

```text
Core API queues
├── notifications
├── media
└── events

AI queues
├── ai.chat
├── ai.quiz
├── ai.exam
├── ai.embedding
├── ai.blog.*
```

AI workers must not consume Core API jobs accidentally.

---

# 34. Event Architecture

The Core API should emit domain events.

Examples:

```text
CourseCreated
CourseUpdated
ChapterPublished
TranscriptCreated
ExamSubmitted
PostCreated
PostPublished
```

AI service can subscribe to relevant events.

Example:

```text
ChapterPublished
       ↓
Embedding Job
       ↓
Vector Store
```

---

# 35. Transactional Event Safety

For important events, use an outbox pattern.

Example:

```text
BEGIN TRANSACTION

UPDATE chapter

INSERT outbox_event

COMMIT
```

Then:

```text
Outbox Publisher
      ↓
Redis/BullMQ
      ↓
AI Worker
```

This prevents database state and asynchronous event state from becoming inconsistent.

---

# 36. Error Handling

Every service must have structured errors.

Example:

```json
{
  "error": {
    "code": "COURSE_NOT_FOUND",
    "message": "Course not found",
    "requestId": "req_123"
  }
}
```

Do not expose:

- stack traces
- database errors
- provider secrets
- internal infrastructure details

to users.

Next.js guidance similarly recommends avoiding sensitive information in client-visible errors and validating incoming payloads.

---

# 37. Observability

All services must generate structured logs.

Every request/job should have:

```text
requestId
traceId
userId
jobId
service
duration
status
```

Example:

```text
traceId=tr_123
service=web
       ↓
service=core-api
       ↓
jobId=ai_123
       ↓
service=ai-service
```

---

# 38. AI Observability, Token Quotas & Hard Cost Controls

AI-specific metrics must include:

```text
model
provider
input_tokens
output_tokens
latency
estimated_cost
success_rate
retry_count
failure_reason
```

This allows the team to identify expensive or unreliable AI workflows.

### Token Quotas & Hard Cost Controls

- **Active Limits:** Implement pre-execution budget checks before invoking LLM calls.
- **Rate Limits & Caps:** Enforce per-user token quotas (e.g., 50k tokens/day for free tier) stored in Redis.
- **Global Circuit Breaker:** Abort asynchronous background jobs (e.g., automated blog generation) if monthly provider spending reaches hard account limits.

---

# 39. Health Checks

Every service must expose health endpoints.

Web:

```text
/health
```

Core API:

```text
/api/v1/health
/api/v1/health/ready
/api/v1/health/live
```

AI:

```text
/ai/v1/health
/ai/v1/health/ready
/ai/v1/health/live
```

Readiness should verify required dependencies.

---

# 40. Development Environment

Developers must be able to start each service independently.

Examples:

```text
pnpm web:dev
pnpm api:dev
pnpm ai:dev
```

Or:

```text
pnpm dev
```

for the complete local environment.

A developer working only on frontend should not need to understand the AI implementation.

---

# 41. Docker Architecture

Development:

```text
docker-compose.yml

postgres
redis
minio
core-api
ai-service
web
```

The services must communicate using Docker network names.

Example:

```text
http://core-api:4000
http://ai-service:5000
postgres:5432
redis:6379
```

---

# 42. Environment Variables

Each service must own its environment variables.

## Web

```text
NEXT_PUBLIC_*
CORE_API_URL
AI_API_URL
AUTH_PUBLIC_*
```

## Core API

```text
DATABASE_URL
REDIS_URL
JWT_SECRET
S3_ENDPOINT
S3_ACCESS_KEY
S3_SECRET_KEY
SERVICE_AUTH_*
```

## AI

```text
DATABASE_URL (for pgvector access if applicable)
REDIS_URL
CORE_API_URL
LLM_API_KEY
EMBEDDING_API_KEY
AI_SERVICE_SECRET
```

Secrets must never be committed to Git.

---

# 43. Frontend API Client

The frontend should use a centralized API client.

Example:

```text
apps/web/src/lib/api/
├── client.ts
├── auth.ts
├── courses.ts
├── exams.ts
├── posts.ts
└── users.ts
```

Components should not contain raw backend URLs.

Avoid:

```typescript
fetch("http://localhost:4000/api/v1/courses")
```

inside components.

Prefer:

```typescript
api.courses.get(...)
```

---

# 44. AI Client

The web application should use a dedicated AI client.

Example:

```text
apps/web/src/lib/ai/
├── client.ts
├── tutor.ts
├── quiz.ts
└── jobs.ts
```

The client should not expose internal AI service URLs to the browser unless explicitly required.

---

# 45. Streaming AI Responses

AI tutor responses should support streaming.

Preferred flow:

```text
Browser
   ↓
Next.js
   ↓
AI Service
   ↓
LLM
```

The AI service owns the AI stream.

Next.js acts as the presentation/BFF boundary.

---

# 46. Security Requirements

All services must implement:

- authentication
- authorization
- input validation
- rate limiting
- request size limits
- timeout handling
- secure headers
- secret management
- audit logging
- service authentication

AI additionally requires:

- prompt injection protection
- tool permission restrictions
- output validation
- token limits
- model cost limits
- recursion limits
- untrusted-context isolation

---

# 47. Testing Strategy

## Web

- component tests
- integration tests
- E2E tests

## Core API

- unit tests
- repository tests
- API integration tests
- authentication tests
- authorization tests
- database tests

## AI

- pipeline tests
- prompt tests
- schema tests
- RAG retrieval tests
- worker tests
- AI evaluation tests
- regression tests

---

# 48. AI Evaluation Dataset

Create:

```text
server/ai-service/tests/evals/
├── tutor/
├── quiz/
├── rag/
├── exam/
└── blog/
```

Each model/prompt change should be testable against known scenarios.

Track:

```text
accuracy
relevance
hallucination
format correctness
citation correctness
curriculum alignment
```

---

# 49. CI/CD

Pull requests should validate:

```text
Lint
 ↓
Typecheck
 ↓
Unit tests
 ↓
API tests
 ↓
AI tests
 ↓
Build
```

Deployment:

```text
Build
 ↓
Test
 ↓
Database migration
 ↓
Deploy Core API
 ↓
Deploy AI
 ↓
Deploy Web
 ↓
Smoke tests
```

Database migration should be a controlled deployment step rather than an application startup side effect. Prisma recommends automated CI/CD for production migration deployment.

---

# 50. Migration Strategy From Current Project

This project must be migrated incrementally.

Do NOT rewrite the entire application at once.

### Phase-by-Phase Migration, Rollback & Compatibility Specs

- **Expand-Contract Schema Migrations:** All PostgreSQL database schema changes must be non-breaking (e.g., additive columns/tables first).
- **Feature Flag Routing:** Gate API proxying in `apps/web` behind feature flags. If `core-api` encounters critical defects during migration phase 3, the web application falls back to legacy route handlers via flag toggles.
- **Version Matrix:** Maintain strict version headers (`X-Api-Version: v1`) to ensure zero-downtime deployments when rolling out API updates prior to UI releases.

## Phase 1 — Repository Preparation

Create:

```text
apps/web
server/core-api
server/ai-service
packages/
```

Move the existing Next.js application into:

```text
apps/web
```

without changing functionality.

Goal:

```text
No behavior change.
```

---

# 51. Phase 2 — Extract Database

Move:

```text
Prisma schema
Prisma client
repositories
database logic
```

into:

```text
server/core-api
```

Remove Prisma from Web.

---

# 52. Phase 3 — Extract API

Move existing:

```text
/api
Server Actions
backend business logic
```

into Core API modules.

Replace:

```text
Next.js → Prisma
```

with:

```text
Next.js → Core API → Prisma
```

---

# 53. Phase 4 — Extract AI

Move all AI-related functionality out of Next.js.

This includes:

```text
LLM calls
prompts
RAG
embeddings
AI tools
quiz generation
exam analysis
chat
blog generation
AI utilities
```

into:

```text
server/ai-service
```

---

# 54. Phase 5 — Extract Background Jobs

Move long-running operations into workers.

```text
Before:

Next.js
 ↓
AI generation
 ↓
HTTP request remains active
```

After:

```text
Next.js
 ↓
Core API
 ↓
Queue
 ↓
AI Worker
```

---

# 55. Phase 6 — Remove Legacy Backend

After all API functionality has migrated:

Remove from Web:

```text
Prisma
database utilities
server-only repositories
AI providers
AI workers
backend business services
```

The Web application should become substantially smaller.

---

# 56. Definition of Done

The modularization is complete when:

- [ ] Next.js contains no Prisma dependency
- [ ] Next.js contains no direct database access
- [ ] Core API owns PostgreSQL
- [ ] Vector storage standardized on PostgreSQL pgvector extension
- [ ] Core API owns Prisma
- [ ] Core API exposes versioned REST API
- [ ] OpenAPI contract and auto-generated typed SDK (@jahat/api-contracts) exist
- [ ] AI service is independently runnable on Node.js + TypeScript
- [ ] AI service owns LLM integrations with multi-provider fallbacks and circuit breakers
- [ ] AI workers are independent processes consuming BullMQ queues natively
- [ ] Token quotas and hard cost control circuits enforced in AI Service
- [ ] Blog generation runs asynchronously
- [ ] AI jobs support retries
- [ ] AI jobs are idempotent
- [ ] AI job status is persisted
- [ ] AI service has health endpoints
- [ ] Core API has health endpoints
- [ ] Service-to-service scoped authorization middleware exists
- [ ] SSR Auth and tracing context forwarded from apps/web to core-api
- [ ] Redis/BullMQ is isolated by queue names
- [ ] Database migrations are controlled through deployment
- [ ] Web communicates with backend through API clients
- [ ] Existing website functionality continues working
- [ ] Existing authentication continues working
- [ ] Existing database data remains intact
- [ ] Existing AI functionality remains available
- [ ] Automatic blog generation remains available

---

# 57. Success Metrics

The architecture should achieve measurable improvements.

## Development

Target:

- smaller Next.js dependency graph
- faster frontend build
- faster frontend startup
- easier debugging
- independent AI development
- independent backend development

## Reliability

Target:

- AI failures do not crash the website
- AI jobs survive worker restarts
- failed AI jobs can retry
- duplicate jobs do not duplicate content

## Maintainability

Target:

```text
Frontend developer
→ apps/web

Backend developer
→ server/core-api

AI developer
→ server/ai-service
```

Each developer should be able to work primarily inside their service.

---

# 58. Non-Goals

This phase does NOT require:

- Kubernetes
- service mesh
- dozens of microservices
- GraphQL
- event sourcing
- distributed databases
- multiple PostgreSQL databases
- multiple Redis clusters
- complex cloud orchestration

The goal is **modularization**, not premature microservice complexity.

---

# 59. Final Target

The final architecture for this phase is:

```text
                         ┌─────────────────┐
                         │    INTERNET     │
                         └────────┬────────┘
                                  │
                                  ▼
                       ┌────────────────────┐
                       │      WEB           │
                       │      Next.js       │
                       │                    │
                       │ UI / SSR / SEO     │
                       └─────────┬──────────┘
                                 │
                                 │ HTTP
                                 ▼
                       ┌────────────────────┐
                       │     CORE API       │
                       │                    │
                       │ Auth               │
                       │ Users              │
                       │ Courses            │
                       │ Exams              │
                       │ Posts              │
                       │ Media              │
                       │ Business Logic     │
                       └───────┬───────┬────┘
                               │       │
                         SQL   │       │ Events
                               │       │
                               ▼       ▼
                         PostgreSQL   Redis
                                       │
                                       │ Jobs
                                       ▼
                         ┌────────────────────┐
                         │    AI SERVICE      │
                         │                    │
                         │ AI API             │
                         │ AI Tutor            │
                         │ RAG                 │
                         │ Quiz Engine         │
                         │ Exam Engine         │
                         │ Embeddings          │
                         │ Blog AI             │
                         │ AI Evaluation       │
                         └─────────┬──────────┘
                                   │
                                   ▼
                            LLM / AI Providers
```

---

# 60. Architectural Principle for Future Expansion

The architecture must allow additional services to be extracted later without requiring another major rewrite.

Potential future services may include:

```text
server/
├── core-api
├── ai-service
├── notification-service
├── media-service
├── analytics-service
└── search-service
```

However, these services should only be extracted when there is a concrete operational or scaling reason.

The current target is therefore:

```text
3 applications
+
1 PostgreSQL
+
1 Redis
+
1 object-storage layer
```

rather than immediately creating a large microservice ecosystem.

---

# 61. Final Architecture Decision

The implementation should follow this rule:

```text
Next.js
=
Presentation

Core API
=
Business + Database

AI Service
=
AI + Workers + Automatic Blog

PostgreSQL
=
Persistent Business Data

Redis/BullMQ
=
Asynchronous Processing

Object Storage
=
Files / Media
```

This architecture directly addresses the original problem: the Next.js application should no longer be responsible for **UI + database + API + AI + background processing simultaneously**.

The result should be a system where changing the AI pipeline does not require understanding the frontend, changing database business logic does not require editing Next.js routes, and changing the UI does not risk modifying AI or database infrastructure.