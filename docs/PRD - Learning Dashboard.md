# **Product Requirement Document (PRD)**

## **Feature Title: Learning Dashboard Page (/dashboard/learn)**

**Target Release:** v1.x

**Status:** Draft / Ready for Development

**Audience:** Frontend & Backend Engineers, UI/UX Designers

## **1\. Executive Summary & Objectives**

The goal of this feature is to provide enrolled students with a dedicated, distraction-free learning dashboard located at /dashboard/learn.

Currently, users view course details or standalone videos on separate pages. This feature introduces a unified, two-column interactive layout:

* **Navigation (Left Side \- RTL Context):** Expandable tree/accordion of course chapters and lessons with progress tracking and active state indicators.  
* **Media Player & Content (Right Side \- RTL Context):** HLS-compatible video player, video quality selector, lesson notes/materials, and progress/completion toggles.

*Note: As this application operates in an RTL (Persian/Farsi) environment, the Left/Right layout follows standard RTL layout flow or responsive split-view guidelines.*

## **2\. Target Audience & User Stories**

### **Target Audience**

* Enrolled students who purchased or have access to one or more courses.

### **User Stories**

1. **As a student**, I want to see a list of all chapters and lessons for my enrolled course in a sidebar so that I can easily navigate between lessons.  
2. **As a student**, I want to watch HLS video streams seamlessly on the right side without navigating away from my course syllabus.  
3. **As a student**, I want the current lesson to be highlighted and the player to automatically load its video when selected.  
4. **As a student**, I want to mark lessons as completed and automatically advance to the next lesson when a video ends.  
5. **As a mobile user**, I want to toggle or collapse the sidebar menu so that the video player takes up the full width of my screen.

## **3\. UI/UX Specifications & Layout**

### **3.1 Layout Architecture (RTL Aware)**

* **Desktop Layout (md: breakpoint and above):**  
  * **Sidebar Panel (Width: 320px \- 380px):**  
    * Search / filter within lessons (optional).  
    * Course Title & Overall Completion Progress Bar (e.g., 45% Completed).  
    * Accordion/Collapsible list for **Chapters**.  
    * Nested list of **Lessons** under each chapter with duration badges and status icons (Completed CheckCircle, Current PlayCircle, Locked Lock).  
  * **Main Content Area (Flex 1):**  
    * **Header:** Course title breadcrumb, Sidebar Toggle button (for full-screen focus mode), Next/Previous lesson buttons.  
    * **Video Container:** Aspect-ratio 16:9 HLS Video Player (src/components/ui/glass-video-player.tsx or SecureVideoPlayer).  
    * **Lesson Info Panel (Below Video):**  
      * Lesson Title & Action Bar ("Mark as Complete" button).  
      * Tabs / Accordions for:  
        * Lesson Description & Notes  
        * Downloadable Resources / Attachments  
        * Discussion / Q\&A Comments (/api/comments)  
* **Mobile Layout (\< md: breakpoint):**  
  * Sticky Video Player at the top.  
  * Tabbed interface or Sheet/Drawer below the player to switch between "Course Syllabus / Lessons" and "Lesson Notes / Comments".

## **4\. Technical Architecture & Component Breakdown**

### **4.1 Route & File Structure**

src/app/(dashboard)/dashboard/learn/  
├── page.tsx                  \# Server Component (auth check, fetch enrolled courses/lessons)  
└── LearnDashboardClient.tsx  \# Client Component (handles active lesson state, video player, sidebar toggle)

### **4.2 Reusable Components to Integration**

* src/components/ui/glass-video-player.tsx or src/components/v1/secure-video-player.tsx: Used for playing HLS Streams (.m3u8).  
* src/components/ui/accordion.tsx: Used for Chapter / Lesson collapsible list.  
* src/components/ui/progress.tsx: Visual indicator for course completion percentage.

### **4.3 Key State Management (LearnDashboardClient)**

* selectedCourseId: Active course ID (selectable from a dropdown if user owns multiple courses, defaults to query param ?courseId=xyz or first enrolled course).  
* activeLessonId: ID of the currently playing lesson.  
* completedLessonIds: Set/Array of completed lesson IDs for real-time progress calculations.  
* isSidebarOpen: Boolean state for collapsing/expanding the lesson tree.

## **5\. Data Model & API Requirements**

### **5.1 Prisma Schema Reference**

The system relies on existing models in prisma/schema.prisma:

* Course (id, title, slug, thumbnail, chapters)  
* CourseChapter (id, courseId, title, order, lessons)  
* CourseLesson (id, chapterId, title, order, videoAssetId, duration, isFree)  
* VideoAsset (id, hlsUrl, duration, status)  
* UserProgress / LessonProgress (userId, lessonId, isCompleted, watchedSeconds)

### **5.2 Required API Endpoints / Server Actions**

1. **GET /api/user/courses/learn** or Server Component Fetch:  
   * Query enrolled courses for the logged-in user with nested chapters, lessons, and completion status.  
2. **POST /api/user/progress**:  
   * Body: { lessonId: string, isCompleted: boolean }  
   * Updates or creates progress records in PostgreSQL.  
3. **GET /api/v1/media/playlist?videoAssetId=...**:  
   * Provides secure HLS playback URL/tokens for the video player.

## **6\. Acceptance Criteria (Definition of Done)**

* \[ \] Navigating to /dashboard/learn renders the learning interface for authenticated users.  
* \[ \] Non-enrolled users attempting to access /dashboard/learn?courseId=... are gracefully redirected to the course sales page or checkout.  
* \[ \] Chapter/Lesson list correctly highlights the active lesson.  
* \[ \] Clicking any accessible lesson updates the right-side video player URL and loads the corresponding video instantly.  
* \[ \] HLS streaming works seamlessly with quality selection and volume/fullscreen controls.  
* \[ \] Clicking "Mark as Completed" updates user progress in the DB and reflects immediately in the sidebar progress bar.  
* \[ \] Automatically loads the next lesson when the current video finishes playing.  
* \[ \] Responsive design functions smoothly on both mobile and desktop screens.  
* \[ \] Persian typography (IranSans font) and RTL alignment are verified across all panels.

## **7\. Implementation Milestones**

1. **Phase 1 (Data & Server Query):** Create helper queries in src/lib/db/queries.ts to fetch enrolled courses with full chapter/lesson hierarchy and completion states.  
2. **Phase 2 (Layout & UI):** Build /dashboard/learn/page.tsx and LearnDashboardClient.tsx using Tailwind CSS and Lucide icons.  
3. **Phase 3 (Video Integration & State):** Connect GlassVideoPlayer or SecureVideoPlayer with dynamic HLS source switching and auto-advance logic.  
4. **Phase 4 (Progress Sync):** Implement the Server Action / API call for toggling lesson completion.  
5. **Phase 5 (Testing & Refinement):** Test on mobile devices, verify RTL layout, and ensure accessibility.

An architectural PRD document \`PRD\_LEARN\_DASHBOARD.md\` has been generated. You can reference this document while implementing the feature step-by-step.  
