# Jahat Platform Role-Based Technical & Data Logic Flows

This document details the backend execution logic, state machines, database mutations, and asynchronous pipelines for each role: **User**, **Student**, **Admin**, **Writer**, and **Super Writer**.

---

## 1. User & Enrollment Logic Flow (Checkout & Provisioning)

```mermaid
sequenceDiagram
    autonumber
    actor User as Public User
    participant Web as Web / Client App
    participant Core as Core API (/api/v1)
    participant DB as PostgreSQL
    participant Gateway as Zarinpal Gateway

    User->>Web: Click Purchase Course
    Web->>Core: POST /api/v1/orders/checkout { courseId }
    Core->>DB: Check active enrollment & create Order (PENDING)
    Core->>Gateway: Request payment authority token
    Gateway-->>Core: Return authority & payment URL
    Core-->>Web: Redirect URL
    Web->>Gateway: User completes payment

    Gateway->>Web: Callback to /payment/verify?Authority=...&Status=OK
    Web->>Core: POST /api/v1/orders/verify { authority }
    Core->>Gateway: Confirm transaction verification
    Gateway-->>Core: Verification OK (RefID: 123456)
    Core->>DB: Atomic Transaction:
    Note over Core,DB: 1. Update Order status = PAID<br/>2. Create Enrollment (userId, courseId)<br/>3. Initialize CourseProgress (0%)
    Core-->>Web: Provisioning Complete
    Web-->>User: Navigate to /dashboard/learn?courseId=...
```

---

## 2. Student Learning & Gamification Logic Flow

### 2.1 Video Playback & Timestamp Synchronization
1. **Resume Handshake**:
   - `GET /api/v1/courses/:courseId/lessons/:lessonId/stream` returns signed HLS URL and last saved `playbackPosition` (in seconds).
2. **Periodic Progress Ping**:
   - Every 15 seconds, client sends `POST /api/v1/progress/ping`:
     ```json
     { "lessonId": "les_123", "timestamp": 245, "completed": false }
     ```
   - Server updates `LessonProgress` record.
3. **Lesson Completion State Machine**:
   - Triggered when playback reaches $90\%$ duration or student clicks "Mark Complete".
   - Server checks if all sequential lessons in current chapter are complete:
     - If yes, advances course completion percentage and checks milestone threshold.
     - Unlocks subsequent roadmap node in `RoadmapProgress`.

### 2.2 Boss Battle & Pet Mastery Mutation
```mermaid
flowchart TD
    SubmitExam[Student Submits Boss Quiz Answers] --> CalculateScore[Server Evaluates Objective Answers]
    CalculateScore --> PassCheck{Score >= 75%?}
    PassCheck -->|No| Remediation[Trigger Remediation Node & Record Weakness Tag]
    PassCheck -->|Yes| AwardLoot[Execute Atomic DB Transaction:]

    subgraph Atomic DB Transaction
        AwardLoot --> UpdateBoss[Mark BossBattleNode = DEFEATED]
        UpdateBoss --> AddXP[Increment User XP +500]
        AddXP --> AddGems[Increment User Gems +10]
        AddGems --> LevelPet[Update PetState: XP +250 -> Check Level Up]
        LevelPet --> UnlockNext[Set Next RoadmapNode = UNLOCKED]
    end

    UnlockNext --> Broadcast[Emit Realtime WS / SSE Event to Mobile Client]
```

---

## 3. Admin Visual Roadmap & Curriculum Logic Flow

### 3.1 Graph Validation & Cycle Prevention Algorithm
When an administrator saves a curriculum graph via `PUT /api/v1/courses/:id/roadmap`:

1. **Cycle Detection (Topological Sort / Kahn's Algorithm)**:
   - Construct adjacency list from submitted `edges: Array<{ source: string, target: string }>`.
   - Calculate in-degrees for all nodes.
   - If circular dependency detected, reject request with `400 BAD_REQUEST`:
     ```json
     { "success": false, "error": "CYCLIC_DEPENDENCY_DETECTED", "cycle": ["node_1", "node_3", "node_1"] }
     ```
2. **Validation of Prerequisites**:
   - Ensure every edge points to an existing node within the course boundary.
3. **Atomic Persistence**:
   - Delete obsolete edges; upsert modified nodes; commit new adjacency graph.

---

## 4. Writer Content Pipeline & Action Request Flow

Writers are restricted from directly mutating live production blog content:

```mermaid
sequenceDiagram
    autonumber
    actor Writer as Staff Writer
    participant Web as Admin Blog Editor
    participant Core as Core API
    participant S3 as S3 Storage
    participant DB as PostgreSQL

    Writer->>Web: Upload Diagram Image
    Web->>Core: POST /api/v1/media/presign-upload { filename }
    Core->>Core: Enforce Prefix: s3://jahat-storage/{writerUserId}/blog/...
    Core-->>Web: Presigned S3 Upload URL
    Web->>S3: PUT raw image data

    Writer->>Web: Click "Submit Article for Review"
    Web->>Core: POST /api/v1/posts/action { title, content, slug, tags }
    Core->>DB: 1. Upsert Post (status: PENDING_REVIEW)<br/>2. Create PostAction (type: PUBLISH, status: PENDING, requestedBy: writerId)
    Core-->>Web: Return 201 Created (Pending Editorial Approval)
```

---

## 5. Super Writer & AI Autonomous Flow (Editorial Governance)

Super Writers oversee pending human and autonomous AI contributions:

### 5.1 AI Autonomous Blog Ingestion Flow
1. `server/ai-service` completes the 4-stage research, outline, and drafting pipeline.
2. Posts generated payload to Core API with internal credentials:
   - Header: `X-Internal-Service-Key: ${INTERNAL_SERVICE_KEY}`.
   - Endpoint: `POST /api/v1/posts/internal/draft`.
3. Core API creates a draft post and inserts a `PostAction` with `requestedBy: "AGENT_AI"`.

### 5.2 Super Writer Approval & Publishing Execution
```mermaid
sequenceDiagram
    autonumber
    actor Super as Super Writer
    participant Web as Admin Review Cockpit
    participant Core as Core API
    participant DB as PostgreSQL
    participant Search as Search Index / Sitemaps

    Super->>Web: Inspect Pending PostAction
    Super->>Web: Click "Approve & Publish"
    Web->>Core: POST /api/v1/posts/actions/:id/approve
    Core->>Core: Verify permission (blog.approveActions)
    Core->>DB: Atomic Transaction:
    Note over Core,DB: 1. Update PostAction status = APPROVED, reviewedBy = superId<br/>2. Update Post status = PUBLISHED, publishedAt = NOW()<br/>3. Recompute Category / Tag post counts
    Core->>Search: Invalidate cached post & trigger sitemap rebuild
    Core-->>Web: Return 200 OK (Post Live)
```
