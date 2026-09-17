# Production Implementation Notes: JAHAT Lesson Redesign

**Author:** LEAD AGENT  
**Date:** September 2026  
**Scope:** Architecture, component inventory, data flow, state management, and edge-case handling.

---

## 1. Component Architecture & File Structure

```
apps/web/src/
├── app/(learn)/dashboard/learn/[slug]/
│   ├── page.tsx                      # Server Component (data fetch, DB relations, auth)
│   └── LearnDashboardClient.tsx      # Main Client Orchestrator (state, layout, shortcuts)
│
└── components/learn/
    ├── types.ts                      # Shared TypeScript definitions
    ├── VideoStage.tsx                # 16:9 HLS stage, 10s cancelable countdown, resume banner
    ├── LessonActionBar.tsx           # Prev/Next navigation, Complete toggle, Theater button
    ├── WorkstationTabs.tsx           # 5 Tabs: Overview, Notes, Transcript, Resources, Q&A
    ├── CurriculumSidebar.tsx         # Desktop collapsible drawer with search & progress
    ├── CurriculumBottomSheet.tsx     # Mobile slide-up bottom sheet with drag handle
    └── MobileStickyThumbBar.tsx      # Fixed bottom thumb zone bar with iOS safe-area insets
```

---

## 2. Key Features Implemented

### 2.1 The 10-Second Cancelable Auto-Advance Overlay (`VideoStage.tsx`)
- Triggered when the video ends (`onEnded`).
- Renders an in-stage semi-transparent dark card showing next lesson title and duration.
- Displays an animated circular SVG countdown timer (10 to 0).
- Pressing `Escape` or clicking "لغو انتقال" dismisses the countdown and prevents navigation.
- Automatically pauses countdown if user is typing in notes or comments (`focusin` event listener).

### 2.2 Playback Resumption Banner (`VideoStage.tsx`)
- If the user previously watched more than 30 seconds of a lesson, an ambient badge appears:
  *"ادامه مشاهده از ۰۴:۱۵؟"* with "بله، ادامه" and "از ابتدا".

### 2.3 Timestamped Personal Notes (`WorkstationTabs.tsx`)
- Learner can click "ثبت یادداشت در زمان فعلی".
- Form captures current video second (`Math.floor(currentTime)`).
- Stored offline in `localStorage` under `jahat_notes_<courseId>_<lessonId>`.
- Includes one-click copy and delete actions.
- Clicking any note seeks the video to that exact second.

### 2.4 Synchronized Transcript Tab (`WorkstationTabs.tsx`)
- Renders `TranscriptChunk` records from the database.
- Keyword search filter within transcript text.
- Highlights active paragraph based on `currentPlaybackTime`.
- Clicking any paragraph seeks video to `startSecond`.

### 2.5 Theater / Focus Mode (`LearnDashboardClient.tsx`)
- Pressing `T` or clicking the theater icon expands the video canvas to full container width.
- Switches page background to `#070b14` dark ambient mode.
- Collapses desktop curriculum drawer into background without disrupting playback.

### 2.6 Mobile Ergonomics (`CurriculumBottomSheet.tsx` & `MobileStickyThumbBar.tsx`)
- Replaces the legacy full-screen menu with a modern slide-up bottom sheet with physical drag handle.
- Fixed bottom thumb bar adheres to `env(safe-area-inset-bottom)` to prevent collisions with the iOS home indicator.
- Minimum 48×48px touch targets for all buttons.
