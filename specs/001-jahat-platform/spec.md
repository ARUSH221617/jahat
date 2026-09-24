# Feature Specification: Jahat Educational Platform Core Architecture & Learning Experience

**Feature Branch**: `001-jahat-platform`

**Created**: 2026-09-23

**Status**: Ready for Review

**Input**: User description: "Jahat educational learning management and AI accelerator platform"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Distraction-Free Lesson Streaming & Progress Tracking (Priority: P1)

A student enrolled in a course accesses the learning workspace, navigates through course chapters and syllabus in an RTL-optimized sidebar, streams high-definition video lessons with auto-resume, takes timestamped notes, and tracks lesson completion.

**Why this priority**: Core value proposition of the educational platform. Without reliable video streaming, navigation, and progress tracking, students cannot consume educational content.

**Independent Test**: Can be tested independently by logging in as an enrolled student, navigating to a purchased course, playing a video lesson, pausing, refreshing, verifying playback resumption at the exact second, and marking the lesson complete to see syllabus progress increment.

**Acceptance Scenarios**:

1. **Given** an enrolled student on the course learning screen, **When** they select a lesson from the chapter list, **Then** the media player loads the video stream, updates the active indicator in the syllabus, and displays the lesson description and attachments.
2. **Given** a student watching a lesson video, **When** the video playback reaches the end, **Then** a 10-second countdown prompt appears offering auto-advance to the next sequential lesson with an explicit option to cancel.
3. **Given** an active video session, **When** the student navigates away or refreshes, **Then** their playback position is saved and restored on next access.
4. **Given** a student completing a lesson, **When** they click "Mark as Complete", **Then** the chapter progress bar and overall course progress percentage update immediately.

---

### User Story 2 - Conceptual Learning Roadmap & Gamified Progression (Priority: P2)

A middle school student navigates their personalized math learning journey through an interactive visual roadmap ("Living World"), seeing unlocked milestones, prerequisite dependencies, conceptual practice nodes, and learning streaks.

**Why this priority**: Differentiates Jahat from traditional video dump portals. Enforces the pedagogy: "Learning → Practice → Stabilization → Review → Mastery".

**Independent Test**: Can be tested independently by viewing the roadmap as a student, inspecting locked vs. unlocked nodes, completing a prerequisite node quiz, and confirming the next milestone unlocks with updated mastery score.

**Acceptance Scenarios**:

1. **Given** a student viewing their course roadmap, **When** they inspect the roadmap canvas, **Then** completed nodes appear highlighted, current nodes show active pulsing indicators, and upcoming nodes show locked status with prerequisite requirements.
2. **Given** a student completing all practice items for a conceptual milestone, **When** they achieve the passing threshold, **Then** the node state transitions to "Mastered" and subsequent connected nodes become accessible.
3. **Given** a student interacting with the roadmap on mobile, **When** they pan and zoom across the map, **Then** the interface maintains 60fps responsiveness and opens node details in a non-disruptive drawer.

---

### User Story 3 - Visual Roadmap Builder & Course Administration (Priority: P3)

An instructor or administrator accesses the administrative dashboard to visually design course curricula, link chapters and lessons as graph nodes, configure unlock prerequisites, attach exams/quizzes, and publish courses.

**Why this priority**: Enables educational content creators and administrators to structure and manage curricula without developer intervention.

**Independent Test**: Can be tested independently by logging into the admin portal with curriculum permissions, creating a multi-node roadmap draft, connecting dependencies, linking lessons, and publishing the curriculum.

**Acceptance Scenarios**:

1. **Given** an authorized administrator in the visual roadmap editor, **When** they add a new node and draw an edge connecting it to a prerequisite node, **Then** the dependency constraint is validated and persisted.
2. **Given** an administrator editing lesson metadata, **When** they upload video assets and attach resource documents, **Then** media processing tasks are triggered and media files are scoped to the authorized storage path.
3. **Given** an unauthorized user attempting to access administrative endpoints or routes, **When** the request is processed, **Then** access is denied with an authorization error.

---

### User Story 4 - Real-Time AI Tutor & Interactive Artifact Workspace (Priority: P4)

A student studying a complex mathematical or scientific concept queries the embedded AI learning assistant, receiving contextual explanations, step-by-step problem-solving guidance, and interactive side-by-side artifact workspaces.

**Why this priority**: Deepens conceptual understanding and provides 24/7 personalized academic support without blocking the primary video playback interface.

**Independent Test**: Can be tested independently by opening the AI tutor chat during a lesson, asking for an explanation of a formula, receiving streamed Persian responses, and viewing generated interactive artifacts in the side-by-side viewer.

**Acceptance Scenarios**:

1. **Given** a student in the lesson interface, **When** they ask a question in the AI tutor sidebar, **Then** the response streams in real-time with Persian mathematical notation properly formatted.
2. **Given** an AI response containing structured code or interactive math widgets, **When** the artifact arrives, **Then** the interface splits into a side-by-side canvas displaying the rendered artifact alongside the conversation.

---

### Edge Cases

- **Intermittent Network Disconnection**: When network connectivity drops during lesson playback or quiz submission, the client caches unsaved progress/responses locally and displays a non-blocking reconnection indicator.
- **Bi-Directional Text in STEM Content**: When Persian explanations contain English equations, code snippets, or mathematical formulas, inline text direction must isolate LTR tokens to prevent punctuation distortion.
- **Session Expiry During Long Study Sessions**: When an authentication token expires while a student is in the middle of a lesson or quiz, the application preserves the current interaction state in local storage before prompting re-authentication.
- **Video Player Orientation Shifts**: On mobile viewports, rotating between portrait and landscape modes must dynamically transition between a split syllabus/video layout and an immersive full-screen player without restarting stream playback.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide an authenticated learning dashboard displaying enrolled courses, chapter breakdowns, and lesson syllabus in Persian right-to-left layout.
- **FR-002**: System MUST stream adaptive HLS video content with user controls for playback speed, quality resolution, and volume.
- **FR-003**: System MUST track and persist student playback timestamps and overall course completion percentages with zero data loss across browser sessions.
- **FR-004**: System MUST display visual roadmap graphs indicating student progress, unlocked milestones, and prerequisite dependencies.
- **FR-005**: System MUST enforce Role-Based Access Control (RBAC) on all administrative routes, curriculum management tools, and media management actions.
- **FR-006**: System MUST isolate media storage paths using user-scoped namespaces and enforce explicit verification for asset modification and deletion.
- **FR-007**: System MUST stream AI conversational responses in real-time with support for side-by-side interactive artifact visualization.
- **FR-008**: System MUST support automated multi-quality video transcoding and secure playback URL generation.
- **FR-009**: System MUST support secure order checkout and payment verification through integrated payment gateways.
- **FR-010**: System MUST provide mobile-responsive interfaces adhering to WCAG 2.2 AA accessibility standards, including 48x48px touch targets and full keyboard navigability.

### Key Entities

- **User**: Represents platform actors (students, instructors, admins) with credentials, role assignments, profile metadata, and enrollment records.
- **Course**: Represents an educational product containing title, description, pricing, difficulty level, Jalali publish dates, and associated chapters.
- **Chapter & Lesson**: Represents hierarchical curriculum units. Lessons include video streaming references, duration, resources, and sequential ordering.
- **Enrollment & Progress**: Represents student relationship to courses, recording active lesson ID, completed lesson IDs, playback timestamps, and aggregate completion score.
- **RoadmapNode & Edge**: Represents the visual curriculum graph, defining conceptual milestones, learning goals, prerequisite dependencies, and mastery criteria.
- **ChatMessage & Artifact**: Represents AI tutor interactions, prompt histories, token usage, and structured visual/code artifacts.
- **Order & Transaction**: Represents student financial transactions, invoice numbers, gateway tracking codes, amounts, and settlement statuses.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Enrolled students can open a course and begin video playback in under 2 seconds on standard broadband connections.
- **SC-002**: Video playback resume accurately restores playback position within +/- 1 second of previous termination in 99% of sessions.
- **SC-003**: 95% of active students successfully complete lesson transitions without manual page refreshes or navigation dead-ends.
- **SC-004**: Administrative users can create, link, and publish a 10-node curriculum roadmap in under 5 minutes using the visual builder.
- **SC-005**: AI tutoring responses begin streaming first tokens within 1.5 seconds of user prompt submission.
- **SC-006**: Mobile layouts achieve 100% compliance with touch target guidelines (minimum 48x48px interactive areas) and WCAG 2.2 AA color contrast ratios (minimum 4.5:1 for body copy).

## Assumptions

- **Target Audience**: Iranian middle-school and high-school students, parents, and educators accessing the platform across modern desktop and mobile browsers.
- **Network Environment**: Designed for domestic network realities with variable latency and intermittent international connectivity; video streaming and assets leverage CDN caching.
- **Language & Formatting**: Persian (Farsi) as the primary system language with Solar Hijri (Jalali) calendar systems and right-to-left layout geometry.
- **Authentication**: Phone-based OTP (One-Time Password) SMS alongside standard credential authentication for student onboarding.
