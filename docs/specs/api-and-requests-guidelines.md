# Jahat Platform API & Request Guidelines

This document defines the REST API standards, request/response envelopes, pagination models, error structures, OpenAPI codegen workflows, and SSE streaming conventions across the Jahat platform.

---

## 1. REST Architecture & Route Hierarchy

All public and client APIs standardize under the `/api/v1` namespace for `core-api` and `/ai/v1` for `ai-service`:

### 1.1 Core API Modules (`server/core-api`)
```
/api/v1/
├── auth/
│   ├── POST /send-otp               # Dispatches 6-digit OTP SMS
│   ├── POST /verify-otp             # Validates OTP & returns JWT pair
│   ├── GET  /me                     # Fetches current user profile & roles
│   └── POST /refresh                # Refreshes expired access tokens
├── courses/
│   ├── GET  /                       # Lists public courses
│   ├── GET  /:id                    # Course syllabus & metadata
│   ├── GET  /:id/roadmap            # Visual curriculum graph
│   └── PUT  /:id/roadmap            # [ADMIN] Saves & validates roadmap graph
├── lessons/
│   ├── GET  /:id/stream             # Resolves authenticated HLS video URL
│   └── POST /:id/complete           # Marks lesson as completed
├── progress/
│   ├── GET  /                       # Student course progress
│   └── POST /ping                   # Synchronizes video playback second
├── exams/
│   ├── GET  /:id                    # Exam questions & time limit
│   ├── POST /:id/submit             # Submits objective/subjective answers
│   └── POST /:id/grade              # [ADMIN/TEACHER] Grades exam paper
├── gamification/
│   ├── GET  /state                  # Current XP, gems, streak, and pet stats
│   ├── POST /boss/battle            # Enters boss battle arena
│   └── POST /pet/feed               # Feeds pet companion to increase level
├── orders/
│   ├── POST /checkout               # Creates order & requests Zarinpal token
│   └── POST /verify                 # Verifies gateway callback authority
└── sync/
    └── POST /batch                  # Mobile offline-first delta sync
```

### 1.2 AI Service Routes (`server/ai-service`)
```
/ai/v1/
├── chat/stream                      # SSE real-time AI tutor streaming
├── quiz/generate                    # Generates quiz items from transcript
├── blog/pipeline/start              # Triggers 4-stage autonomous blog run
└── embeddings/query                 # Semantic vector search via pgvector
```

---

## 2. Standard Request & Response Envelopes

Every JSON endpoint must strictly return standard envelope structures matching `ApiResponse<T>`:

### 2.1 Success Response Envelope
```json
{
  "success": true,
  "data": {
    "id": "crs_cm123abc",
    "title": "ریاضی هفتم - آموزش مفهومی",
    "price": 1250000,
    "enrolledStudents": 420
  }
}
```

### 2.2 Error Response Envelope
```json
{
  "success": false,
  "error": "UNAUTHORIZED_ACCESS",
  "message": "برای دسترسی به این محتوا باید ابتدا وارد حساب کاربری خود شوید."
}
```

---

## 3. Pagination Standard

Endpoints returning collections must accept query parameters `page` (1-indexed) and `limit` (default: 20, max: 100), returning standard pagination metadata:

```json
{
  "success": true,
  "data": {
    "items": [ ... ],
    "total": 142,
    "page": 1,
    "limit": 20,
    "totalPages": 8
  }
}
```

---

## 4. Authentication & Security Headers

1. **User Bearer Token**:
   - Sent by web and mobile clients:
     ```http
     Authorization: Bearer eyJhbGciOi...
     ```
2. **Internal Service Pre-Shared Key**:
   - High-trust service-to-service communication (`ai-service` $\rightarrow$ `core-api`):
     ```http
     X-Internal-Service-Key: ${INTERNAL_SERVICE_KEY}
     ```
3. **Idempotency Key**:
   - Critical financial and checkout mutations require an idempotency key:
     ```http
     Idempotency-Key: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
     ```

---

## 5. Serialization & Date Conventions

- **Timestamps**: All dates transmitted in API JSON payloads must use **ISO 8601 UTC strings** (e.g., `2026-09-23T14:30:00.000Z`).
- **Client Formatting**: Clients format timestamps into Persian Solar Hijri (Jalali) for presentation using `date-fns-jalali` (web) or `shamsi_date` (Flutter).
- **Number Formats**: Monetary amounts are integers in Iranian Rials (IRR) or Tomans. The currency unit must be explicitly documented in API contracts.

---

## 6. HTTP Status Code Mapping

| Status Code | Reason | Usage Scenario |
| :--- | :--- | :--- |
| `200 OK` | Success | Standard successful GET, PUT, or POST operations. |
| `201 Created` | Created | Resource successfully created (e.g., new order, new post). |
| `400 Bad Request` | Client Error | Schema validation failure, cyclic graph dependency. |
| `401 Unauthorized` | Auth Required | Missing or expired JWT access token. |
| `403 Forbidden` | Access Denied | Insufficient permissions or role restrictions. |
| `404 Not Found` | Missing Resource | Requested entity does not exist. |
| `429 Too Many Requests`| Rate Limited | Exceeded OTP or endpoint rate limits. |
| `500 Server Error` | Internal Failure | Unhandled server exception. |

---

## 7. Real-Time Streaming (SSE Protocol)

The AI tutor and live artifact generators stream output over **Server-Sent Events (SSE)** via `POST /ai/v1/chat/stream`:

- **Headers**:
  ```http
  Content-Type: text/event-stream
  Cache-Control: no-cache
  Connection: keep-alive
  ```
- **Event Frames**:
  ```text
  event: token
  data: {"content": "مفهوم"}

  event: token
  data: {"content": " اتحاد"}

  event: artifact
  data: {"type": "math-widget", "id": "art_1", "payload": "{ ... }"}

  event: done
  data: {"finishReason": "stop", "totalTokens": 184}
  ```

---

## 8. OpenAPI 3.0 & Codegen Pipeline

1. **Authoritative Specification**: `packages/api-contracts/openapi.json`.
2. **Regeneration Script**:
   ```bash
   pnpm --filter @jahat/api-contracts build:contracts
   ```
3. **Generated Artifacts**:
   - `packages/api-contracts/src/schema.ts`: TypeScript types for every request, response, and entity schema.
   - `packages/api-contracts/src/client.ts`: Typed fetch wrapper (`CoreApiClient`) consumed by `apps/web`.
