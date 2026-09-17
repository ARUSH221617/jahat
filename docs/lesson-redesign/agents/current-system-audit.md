# Current JAHAT System Audit: LMS Lesson Experience

**Author:** Agent 03 — Senior UX + Frontend Auditor  
**Date:** September 2026  
**Scope:** In-depth audit of existing routes, components, APIs, database models, and responsive/accessibility implementations.

---

## 1. Audit Overview & Architecture Baseline

### 1.1 Inspected Artifacts
- **Server Route:** `apps/web/src/app/(learn)/dashboard/learn/[slug]/page.tsx`
- **Client Root Component:** `apps/web/src/app/(learn)/dashboard/learn/[slug]/LearnDashboardClient.tsx`
- **Video Player Core:** `apps/web/src/components/ui/video-player.tsx` and `glass-video-player.tsx`
- **Database Schema:** `server/core-api/prisma/schema.prisma` (`Course`, `CourseChapter`, `CourseLesson`, `LessonProgress`, `MediaAsset`, `TranscriptChunk`, `VideoChapter`, `InVideoQuiz`, `Comment`)
- **API Endpoints:**
  - `POST /api/user/progress` (`lessonId`, `completed`, `progress`, `currentTime`)
  - `GET / POST /api/comments` (`type="course"`, `connectId`, `content`, `parentId`)

---

## 2. Issues Classification

### 2.1 P0 — Critical Issues (Blockers & Severe UX Degradation)

1. **Abrupt Video-Ended Navigation (Cognitive Jarring):**
   - *Code Location:* `LearnDashboardClient.tsx:278-285` (`handleVideoEnded`)
   - *Issue:* When the video completes, the client immediately marks completion and calls `handleSelectLesson(nextLesson.id)`. The page immediately shifts to the next lesson with zero transition, countdown, or cancel mechanism. A learner who wanted to replay the ending or write a note is abruptly relocated.
   - *Impact:* Severe disorientation and loss of learner control.

2. **Mobile Sidebar Full-Screen Modal Flaw:**
   - *Code Location:* `LearnDashboardClient.tsx:838-914`
   - *Issue:* On mobile, clicking the menu toggle opens a fixed full-screen modal covering 100% of the screen. It lacks swipe-to-dismiss gestures, bottom-sheet ergonomics, or visual backdrop anchors. It completely occludes the video player while playing audio in the background.
   - *Impact:* Breaks standard mobile LMS patterns; fails Nielsen Norman Group guidelines for mobile drawers.

3. **Loss of Playback Position on Re-entry:**
   - *Code Location:* `LearnDashboardClient.tsx:391-402`
   - *Issue:* Although `page.tsx` fetches `prog.currentTime`, `GlassVideoPlayer` is instantiated with `initialTime={0}` or defaults to start from beginning unless manually wired. The user has no resume prompt ("ادامه از دقیقه ۰۴:۱۵").

---

### 2.2 P1 — High Priority Issues (Major UX & Accessibility Gaps)

1. **Unused Database Assets (Transcript & Chapters):**
   - *Code Location:* `schema.prisma:838-878`
   - *Issue:* The database schema supports `TranscriptChunk` and `VideoChapter`, but `page.tsx` and `LearnDashboardClient.tsx` do not query or display transcripts or video chapter markers at all.
   - *Impact:* High educational value remains completely hidden from the user.

2. **Absence of Personal Timestamped Notes:**
   - *Code Location:* `LearnDashboardClient.tsx:493-525`
   - *Issue:* The tabs only provide "توضیحات و مباحث" (MDX description), "فایل‌های ضمیمه" (Resources), and "پرسش و پاسخ" (Public comments). There is no mechanism for students to record private notes anchored to the video timeline.

3. **Inadequate Focus / Theater Mode:**
   - *Code Location:* `LearnDashboardClient.tsx:365-377`
   - *Issue:* Clicking the sidebar collapse button merely hides the desktop aside (`w-80`), but the video container maintains its standard height (`max-h-[72vh]`) without expanding into a true distraction-free theater layout.

4. **Seekbar Accessibility & Aria Attributes:**
   - *Code Location:* `video-player.tsx:735-775`
   - *Issue:* The progress bar uses a custom `<div>` without explicit `role="slider"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, or `aria-valuetext` in Persian ("۲ دقیقه و ۱۵ ثانیه از ۸ دقیقه"). Screen readers cannot perceive or manipulate video progress.

---

### 2.3 P2 — Medium Priority Issues (Visual & Functional Inconsistencies)

1. **Lack of Optimistic Progress Feedback:**
   - *Code Location:* `LearnDashboardClient.tsx:234-262`
   - *Issue:* While optimistic toggle is partially implemented, the header progress counter (`completionPercentage`) does not trigger a smooth celebratory micro-interaction upon milestone completions (e.g. 100% course completion).

2. **Resources Tab Minimalist Limitation:**
   - *Code Location:* `LearnDashboardClient.tsx:569-613`
   - *Issue:* The resources tab only renders a single attachment URL (`currentLesson.attachmentUrl`). It lacks file size, file extension badges, multiple attachments support, or external reference links.

3. **RTL Direction Flaws in Accordion Chevrons & Numbers:**
   - *Code Location:* `LearnDashboardClient.tsx:441-488`
   - *Issue:* Chevron arrows for "درس قبلی" and "درس بعدی" are manually paired with `ChevronRight` and `ChevronLeft`. In RTL, "Previous" should point right (backwards in time) and "Next" should point left (forward in text flow). While partially reversed, the icons can confuse users without standard bidirectional CSS icons.

---

### 2.4 P3 — Low Priority Issues (Polish & Ergonomics)

1. **Custom Scrollbar Styling:**
   - *Code Location:* `LearnDashboardClient.tsx:752`
   - *Issue:* Standard `custom-scrollbar` class relies on global styles; on Windows Chrome, sidebar scrollbars can appear thick and unstyled if variables fail.

2. **Empty Lesson Descriptions:**
   - *Code Location:* `LearnDashboardClient.tsx:547-550`
   - *Issue:* Displays a plain gray text string when description is null; lacks a friendly illustration or helpful prompt.

---

## 3. Summary Scorecard

| Area | Current Rating | Target Rating | Gap |
| :--- | :---: | :---: | :--- |
| **Cognitive Ergonomics** | 6.5 / 10 | 9.5 / 10 | Abrupt auto-advance, missing resume prompt |
| **Mobile UX** | 5.5 / 10 | 9.5 / 10 | Needs bottom sheet, thumb-zone sticky actions |
| **Accessibility (WCAG 2.2)** | 5.0 / 10 | 9.0 / 10 | Missing slider ARIA, keyboard focus traps in modal |
| **RTL Precision** | 7.5 / 10 | 10.0 / 10 | Perfect separation of LTR media and RTL layout |
| **Feature Completeness** | 6.0 / 10 | 9.5 / 10 | Add timestamped notes, transcript, theater mode |
