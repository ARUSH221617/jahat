# Frontend Architecture: JAHAT Lesson Redesign

**Author:** Agent 10 — Staff Frontend Engineer  
**Date:** September 2026  
**Scope:** Server vs client boundaries, state management, component tree structure, performance optimization, and URL routing.

---

## 1. Server vs. Client Component Boundaries

```
[Server Component: page.tsx]
  │  - Authenticates session (`auth()`)
  │  - Queries PostgreSQL via Prisma (`db.course.findUnique`, `db.lessonProgress.findMany`)
  │  - Fetches serialized chapters, lessons, transcripts, resources
  │  - Computes initial lesson selection server-side
  │
  ▼ Passes Initial Props to:
[Client Component Root: LearnDashboardClient.tsx]
  ├── [TopBar / Header]: Course title, breadcrumb, progress meter, focus toggle
  ├── [VideoStage]:
  │     ├── GlassVideoPlayer (HLS, controls, watermark, time tracking)
  │     ├── AutoAdvanceOverlay (10s cancelable countdown)
  │     └── ResumePromptBanner (if currentTime > 30s)
  ├── [LessonActionBar]: Prev button, Complete toggle, Next button
  ├── [LessonTabsWorkstation]:
  │     ├── [TabOverview]: MDX description & course goals
  │     ├── [TabNotes]: Timestamped notes manager (local + sync)
  │     ├── [TabTranscript]: Searchable transcript chunks with click-to-seek
  │     ├── [TabResources]: Downloadable files & code attachments
  │     └── [TabDiscussion]: Q&A comments with optimistic submission
  ├── [CurriculumSidebar (Desktop)]: Collapsible right-aligned drawer
  └── [CurriculumBottomSheet (Mobile)]: Slide-up modal sheet with drag handle
```

---

## 2. State Management & URL Synchronization

### 2.1 Two-Way URL State
- **Active Lesson:** Tracked in URL query param: `?lesson=<lessonId>`.
  - Enables bookmarking, direct sharing, and browser back/forward navigation.
  - Handled via `router.replace(..., { scroll: false })` to avoid full page re-renders.
- **Active Tab:** Tracked in URL query param: `?tab=overview|notes|transcript|resources|discussion`.
  - Preserves user context across refreshes.

### 2.2 Optimistic Progress State
- Local state `completedMap: Record<string, boolean>` updates instantaneously upon button click.
- Debounced asynchronous POST to `/api/user/progress`.
- If the server rejects the request (network disconnect), gracefully roll back state and display a toast alert.

### 2.3 Notes State Architecture
- Stored in browser `localStorage` under `jahat_notes_<courseId>_<lessonId>` with schema:
  `{ id: string; timestampSec: number; formattedTime: string; text: string; createdAt: string }[]`.
- Seamless offline-first experience with zero latency.
- Clicking any note calls `videoRef.current.currentTime = note.timestampSec`.

---

## 3. Web Vitals & Performance Strategy

1. **Cumulative Layout Shift (CLS = 0.00):**
   - Video container has strict CSS `aspect-ratio: 16 / 9; width: 100%;` with dark placeholder background.
   - Eliminates layout shifting before video metadata arrives.
2. **First Input Delay (FID) / Interaction to Next Paint (INP < 100ms):**
   - Accordion and tab switching are purely local React state with zero blocking calculations.
   - Transcripts are rendered with virtualized or lightweight DOM nodes.
3. **Lazy Loading:**
   - Heavier components (e.g. MDX renderer, complex discussion forms) load with dynamic imports or render only when their respective tab is activated.
