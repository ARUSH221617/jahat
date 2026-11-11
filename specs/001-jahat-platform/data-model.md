# Phase 1 Data Model: Jahat Educational Platform

**Feature**: `001-jahat-platform`  
**Status**: Completed  
**Artifact**: `specs/001-jahat-platform/data-model.md`

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o{ Enrollment : "has"
    User ||--o{ LessonProgress : "tracks"
    User ||--o{ RoadmapProgress : "achieves"
    User ||--|| PetState : "owns"
    User ||--o{ Order : "places"
    User ||--o{ PostAction : "requests/reviews"
    User ||--o{ MediaAction : "requests/reviews"

    Course ||--o{ Chapter : "contains"
    Course ||--o{ Enrollment : "has"
    Course ||--o{ RoadmapNode : "structures"
    Course ||--o{ RoadmapEdge : "connects"

    Chapter ||--o{ Lesson : "contains"
    Lesson ||--o| VideoAsset : "streams"
    Lesson ||--o{ LessonProgress : "records"

    RoadmapNode ||--o{ RoadmapEdge : "source"
    RoadmapNode ||--o{ RoadmapEdge : "target"
    RoadmapNode ||--o{ RoadmapProgress : "tracks"

    Exam ||--o{ Question : "contains"
    Exam ||--o{ ExamSubmission : "records"
```

---

## 2. Core Entities & Field Specifications

### 2.1 User & Authentication
- **`User`**:
  - `id`: String (cuid / uuid) [PK]
  - `phoneNumber`: String (unique, 11 digits format `09xxxxxxxxx`)
  - `role`: Enum `UserRole` (`USER`, `WRITER`, `SUPER_WRITER`, `ADMIN`, `AGENT`)
  - `displayName`: String? (Persian full name)
  - `avatarUrl`: String?
  - `createdAt`: DateTime (default: now)
  - `updatedAt`: DateTime (updated: now)

### 2.2 Course, Curriculum & Media
- **`Course`**:
  - `id`: String [PK]
  - `title`: String (Persian title)
  - `slug`: String (unique URL slug)
  - `description`: String (Markdown/HTML overview)
  - `price`: Int (Amount in Tomans/Rials)
  - `published`: Boolean (default: false)
  - `gradeLevel`: Int (e.g. 7, 8, 9 for middle-school math)
  - `thumbnailUrl`: String?
- **`Chapter`**:
  - `id`: String [PK]
  - `courseId`: String [FK -> Course.id]
  - `title`: String
  - `orderIndex`: Int (sequential sorting within course)
- **`Lesson`**:
  - `id`: String [PK]
  - `chapterId`: String [FK -> Chapter.id]
  - `title`: String
  - `orderIndex`: Int
  - `durationSeconds`: Int
  - `videoAssetId`: String? [FK -> VideoAsset.id]
  - `isFreePreview`: Boolean (default: false)
  - `transcript`: String? (WebVTT or JSON timestamped segments)
- **`VideoAsset`**:
  - `id`: String [PK]
  - `originalFileName`: String
  - `storagePath`: String (e.g., `s3://jahat-storage/uploads/...`)
  - `hlsPlaylistUrl`: String? (Path to `.m3u8` master playlist)
  - `durationSeconds`: Int
  - `status`: Enum `VideoStatus` (`PENDING`, `TRANSCODING`, `READY`, `FAILED`)

### 2.3 Student Progress & Gamification
- **`Enrollment`**:
  - `id`: String [PK]
  - `userId`: String [FK -> User.id]
  - `courseId`: String [FK -> Course.id]
  - `status`: Enum `EnrollmentStatus` (`ACTIVE`, `EXPIRED`, `CANCELLED`)
  - `enrolledAt`: DateTime (default: now)
- **`LessonProgress`**:
  - `id`: String [PK]
  - `userId`: String [FK -> User.id]
  - `lessonId`: String [FK -> Lesson.id]
  - `playbackPosition`: Int (seconds)
  - `isCompleted`: Boolean (default: false)
  - `completedAt`: DateTime?
  - *Unique constraint*: `(userId, lessonId)`
- **`CourseProgress`**:
  - `id`: String [PK]
  - `userId`: String [FK -> User.id]
  - `courseId`: String [FK -> Course.id]
  - `percentage`: Float (0.0 to 100.0)
  - `lastLessonId`: String?
  - `updatedAt`: DateTime
- **`RoadmapNode`**:
  - `id`: String [PK]
  - `courseId`: String [FK -> Course.id]
  - `lessonId`: String? [FK -> Lesson.id]
  - `title`: String
  - `type`: Enum `NodeType` (`VIDEO_LESSON`, `READING`, `QUIZ`, `BOSS_BATTLE`, `FINAL_EXAM`)
  - `posX`: Float (canvas X coordinate)
  - `posY`: Float (canvas Y coordinate)
- **`RoadmapEdge`**:
  - `id`: String [PK]
  - `courseId`: String [FK -> Course.id]
  - `sourceNodeId`: String [FK -> RoadmapNode.id]
  - `targetNodeId`: String [FK -> RoadmapNode.id]
  - *Constraint*: Must not form cycles (validated via Kahn's algorithm)
- **`RoadmapProgress`**:
  - `id`: String [PK]
  - `userId`: String [FK -> User.id]
  - `nodeId`: String [FK -> RoadmapNode.id]
  - `status`: Enum `NodeProgressStatus` (`LOCKED`, `AVAILABLE`, `COMPLETED`, `MASTERED`)
  - `stars`: Int (0 to 3)
- **`PetState`**:
  - `id`: String [PK]
  - `userId`: String [FK -> User.id, unique]
  - `name`: String (Companion mascot name)
  - `level`: Int (default: 1)
  - `currentXp`: Int (default: 0)
  - `gems`: Int (default: 0)
  - `streakDays`: Int (default: 0)
  - `lastActiveDate`: DateTime?

### 2.4 Exams, Submissions & Grading
- **`Exam`**:
  - `id`: String [PK]
  - `title`: String
  - `durationMinutes`: Int
  - `passingScore`: Float
- **`Question`**:
  - `id`: String [PK]
  - `examId`: String [FK -> Exam.id]
  - `type`: Enum `QuestionType` (`MULTIPLE_CHOICE`, `NUMERIC`, `HANDWRITTEN_SCAN`)
  - `prompt`: String (Persian text with embedded KaTeX)
  - `options`: Json? (Array of choices for multiple-choice)
  - `answerKey`: String? (Correct option or numeric value)
  - `points`: Float
- **`ExamSubmission`**:
  - `id`: String [PK]
  - `userId`: String [FK -> User.id]
  - `examId`: String [FK -> Exam.id]
  - `score`: Float?
  - `status`: Enum `SubmissionStatus` (`PENDING_REVIEW`, `GRADED`)
  - `answers`: Json (Submitted answers and scanned image URLs)
  - `feedback`: String? (Teacher evaluation notes)

### 2.5 Content Governance & Media Actions
- **`Post`**:
  - `id`: String [PK]
  - `title`: String
  - `slug`: String (unique)
  - `content`: String (Lexical JSON / Markdown)
  - `authorId`: String [FK -> User.id]
  - `status`: Enum `PostStatus` (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`)
  - `publishedAt`: DateTime?
- **`PostAction`**:
  - `id`: String [PK]
  - `postId`: String [FK -> Post.id]
  - `type`: Enum `ActionType` (`CREATE`, `EDIT`, `DELETE`, `PUBLISH`)
  - `status`: Enum `ActionStatus` (`PENDING`, `APPROVED`, `REJECTED`)
  - `requestedBy`: String [FK -> User.id]
  - `reviewedBy`: String? [FK -> User.id]
  - `reviewNote`: String?
- **`MediaAction`**:
  - `id`: String [PK]
  - `type`: Enum `MediaActionType` (`DELETE`, `RENAME`, `MOVE`)
  - `fileKey`: String (S3 path)
  - `status`: Enum `ActionStatus` (`PENDING`, `APPROVED`, `REJECTED`)
  - `requestedBy`: String [FK -> User.id]
  - `reviewedBy`: String? [FK -> User.id]

### 2.6 Orders & Payments
- **`Order`**:
  - `id`: String [PK]
  - `userId`: String [FK -> User.id]
  - `courseId`: String [FK -> Course.id]
  - `amount`: Int (Price in Tomans/Rials)
  - `status`: Enum `OrderStatus` (`PENDING`, `PAID`, `FAILED`)
  - `authority`: String? (Zarinpal gateway token)
  - `refId`: String? (Bank tracking reference code)
  - `createdAt`: DateTime (default: now)

---

## 3. State Machines & Transitions

### 3.1 Post Editorial Lifecycle
```mermaid
stateDiagram-v2
    [*] --> DRAFT : Writer creates post
    DRAFT --> PENDING_REVIEW : Writer submits PostAction
    PENDING_REVIEW --> PUBLISHED : Super Writer approves
    PENDING_REVIEW --> DRAFT : Super Writer returns with feedback
    PUBLISHED --> PENDING_REVIEW : Writer submits edit request
    PUBLISHED --> [*]
```

### 3.2 Roadmap Node Progression
```mermaid
stateDiagram-v2
    [*] --> LOCKED : Course enrolled
    LOCKED --> AVAILABLE : All prerequisite parent nodes COMPLETED
    AVAILABLE --> COMPLETED : Lesson watched or Quiz passed
    COMPLETED --> MASTERED : Score = 100% or Boss Battle defeated
```
