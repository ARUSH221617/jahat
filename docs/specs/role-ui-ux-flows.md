# Jahat Platform Role-Based UI/UX Flows

This document details the step-by-step user interface and user experience journeys for each distinct platform role: **User (Guest)**, **Student (Enrolled)**, **Admin**, **Writer**, and **Super Writer**.

---

## 1. User Flow (Public Guest / Prospective Learner)

```mermaid
flowchart TD
    Landing[Home Landing Page] --> Browse[Browse Course Catalog]
    Browse --> Detail[Course Detail Page & Free Previews]
    Detail --> AddCart[Add Course to Cart]
    AddCart --> Checkout[Checkout Screen]
    Checkout --> AuthGate{Authenticated?}
    AuthGate -->|No| PhoneAuth[Mobile Phone OTP Login Modal]
    PhoneAuth --> VerifyOTP[Enter 6-Digit OTP]
    VerifyOTP --> GateWay[Redirect to Zarinpal Gateway]
    AuthGate -->|Yes| GateWay
    GateWay --> Callback[Payment Verification Callback]
    Callback --> Onboarding[Welcome & Course Enrollment Dashboard]
```

### 1.1 Journey Steps
1. **Landing & Discovery**:
   - Guest visits `https://jahat.ir` with Persian RTL layout and hero video explaining conceptual math.
   - Browses course cards filtered by educational grade (7th, 8th, 9th grade mathematics).
2. **Evaluation & Course Preview**:
   - Inspects course syllabus, instructor bio, and watches free sample lesson videos via the embedded HLS player.
3. **Cart & Authentication**:
   - Clicks "خرید دوره" (Enroll). If unauthenticated, a bottom sheet or modal requests mobile phone number.
   - Receives SMS OTP; enters 6 digits with auto-advancing input fields and a 120s countdown timer.
4. **Checkout & Payment**:
   - Redirects to Zarinpal secure payment gateway.
   - Upon successful payment, returns to `/payment/verify` displaying a green success banner with tracking code and an immediate "شروع یادگیری" (Start Learning) button.

---

## 2. Student Flow (Enrolled Learner Experience)

```mermaid
flowchart TD
    Dashboard["/dashboard/learn"] --> SelectCourse[Select Course Syllabus]
    SelectCourse --> RoadmapView[Interactive Living World Roadmap]
    RoadmapView --> ClickNode[Click Active Roadmap Node]
    ClickNode --> LessonPlayer[HLS Lesson Video & Split Notes]
    LessonPlayer --> VideoCheck[Interactive In-Video Quiz Checkpoint]
    VideoCheck --> PassQuiz[Correct Answer -> Earn XP]
    PassQuiz --> FinishLesson[Video Complete -> 10s Countdown]
    FinishLesson --> MilestoneComplete{Milestone Reached?}
    MilestoneComplete -->|No| NextLesson[Next Node Unlocked]
    MilestoneComplete -->|Yes| BossArena[Boss Battle Encounter Arena]
    BossArena --> Victory[Boss Defeated -> Earn Gems & Loot]
    Victory --> PetFeed[Feed Mascot Companion in Pet Sanctuary]
```

### 2.1 Journey Steps
1. **Learning Dashboard**:
   - Enrolled student accesses `/dashboard/learn` or opens the mobile application.
   - Views overall course progress percentage, current learning streak (🔥), and daily goal XP.
2. **Roadmap Navigation**:
   - Explores the vertical zigzag course roadmap. Completed nodes display gold stars; the active node shows the pulsing mascot companion.
3. **Interactive Lesson Consumption**:
   - Plays lesson video. Player automatically resumes from prior timestamp.
   - Side notes tab enables taking timestamped notes linked to video playback seconds.
   - At end of video, a 10s countdown prompts auto-transition to the next lesson.
4. **Milestone Challenge & Boss Battle**:
   - Completing a chapter unlocks a Boss Battle node (e.g., `MATH_GOLEM`).
   - Student enters the dark "arena" mood to solve timed conceptual math questions.
   - Successful completion triggers animated health deduction on the boss, unlocking gems and leveling up the pet companion.

---

## 3. Admin Flow (Cockpit & Operations)

```mermaid
flowchart TD
    AdminLogin["/admin Login"] --> Cockpit[Samsung One UI 6.x Admin Cockpit]
    Cockpit --> Choice{Select Operation}
    Choice --> RoadmapBuilder["/admin/courses/[id]/roadmap (Visual Graph Canvas)"]
    Choice --> ExamGrading["/admin/exams/grading (Paper Grading Studio)"]
    Choice --> AICockpit["/admin/ai (AI Agents & RAG Telemetry)"]
    Choice --> UserMgmt["/admin/users (RBAC & Roles)"]

    RoadmapBuilder --> DragNode[Drag & Connect Nodes, Set Prerequisites]
    RoadmapBuilder --> SaveGraph[Cycle Validation & Publish Graph]

    ExamGrading --> InspectPaper[Zoom, Pan & Rotate Student Paper]
    ExamGrading --> ScoreInput[Submit Scores & Audio/Text Feedback]
```

### 3.1 Journey Steps
1. **Administrative Cockpit**:
   - Administrator logs in to `/admin` styled with Samsung One UI squircles and clear module cards.
2. **Visual Curriculum & Roadmap Builder**:
   - Opens `/admin/courses/[id]/roadmap`.
   - Drags new lesson and quiz nodes onto the canvas, drawing directional edges between them to establish prerequisite requirements.
   - Validation engine checks for cyclic dependencies before committing changes.
3. **Exam & Grading Studio**:
   - Accesses pending student exam submissions.
   - Uses interactive canvas to zoom, pan, and rotate high-resolution handwritten paper scans.
   - Enters itemized grades, notes remediation advice, and publishes the certified grade card.
4. **AI & System Observatory**:
   - Monitors BullMQ queue health (`ai.tutor`, `ai.quiz`, `ai.blog`), token usage, and pgvector knowledge chunks.

---

## 4. Writer Flow (Staff Content Creator)

```mermaid
flowchart TD
    WriterDashboard["/admin/blog"] --> CreatePost[Click 'New Article']
    CreatePost --> LexicalEditor[Rich Text Editor (Persian Typography)]
    LexicalEditor --> MediaUpload[Upload Images to Scoped User Directory]
    LexicalEditor --> SaveDraft[Save Article Draft]
    SaveDraft --> SubmitApproval[Submit for Review -> Creates PostAction PENDING]
    SubmitApproval --> AwaitReview[Status: Awaiting Super Writer Approval]
```

### 4.1 Journey Steps
1. **Drafting Educational Articles**:
   - Content writer accesses `/admin/blog` and initiates a new article.
   - Writes in the rich text editor supporting headings, Persian callout boxes, and KaTeX math blocks.
2. **Media Insertion**:
   - Uploads diagrams. Files are saved under `s3://jahat-storage/${userId}/blog/...`.
   - Writer cannot delete existing published images without requesting approval.
3. **Submission for Review**:
   - When drafting is complete, clicking "ارسال برای بررسی" (Submit for Review) transitions post status to `PENDING_REVIEW` and records a `PostAction`.

---

## 5. Super Writer Flow (Lead Content Editor)

```mermaid
flowchart TD
    SuperDashboard["/admin/blog/actions"] --> ReviewQueue[Inspect Pending Post & Media Actions]
    ReviewQueue --> SelectAction[Select Pending Article]
    SelectAction --> DiffView[Visual Diff & Content Review]
    DiffView --> Decision{Editorial Decision}
    Decision -->|Approve| Publish[Approve -> Post Status Set to PUBLISHED]
    Decision -->|Request Changes| SendNotes[Add Editorial Comments -> Return Draft to Writer]
    Decision -->|Direct Authoring| DirectEdit[Create & Publish High-Priority Articles Directly]
```

### 5.1 Journey Steps
1. **Editorial Review Cockpit**:
   - Super Writer visits `/admin/blog/actions` to view pending submissions from Writers and AI generation workers.
2. **Quality Audit & Verification**:
   - Inspects the article content, SEO metadata, reading level, and source citations.
   - Evaluates file operations in the pending `MediaAction` queue.
3. **Approval & Publication**:
   - Clicks "تایید و انتشار" (Approve & Publish). The post immediately goes live on `https://jahat.ir/blog/[slug]` and search engine sitemaps update automatically.
   - If revisions are required, notes feedback and returns the draft to the author.
