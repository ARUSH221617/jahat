# Jahat Platform UX Guidelines & Interaction Ergonomics

This document specifies the interaction design, cognitive ergonomic patterns, video player behaviors, gamified learning loops, and accessibility standards for the Jahat platform.

---

## 1. LMS Lesson Player Experience (`docs/LMS Lesson Experience Redesign.md`)

The learning experience prioritizes sustained cognitive focus, zero layout shift, and intuitive orientation.

### 1.1 Desktop Layout Architecture (Split-Pane Focus)
- **Viewport Structure**:
  - Right Side (RTL Context): Collapsible syllabus sidebar (width: `320px` to `380px`).
  - Left Side (RTL Context): Main content area with 16:9 aspect-ratio video player.
- **Theater / Focus Mode**:
  - Clicking the focus toggle button collapses the syllabus panel completely, smoothly expanding the video container to full container width with darkened backdrop margins.
- **Orientation Anchor**: Within 5 seconds of opening any lesson, the user must immediately perceive:
  1. Exactly which chapter and sequential lesson is active.
  2. Prior watch progress and exact resume timecode.
  3. The next immediate action via a single high-contrast primary button.

### 1.2 Mobile Ergonomics & Thumb Zone Navigation
- **Screen Geometry**:
  - Top third: Pinned 16:9 HLS video player.
  - Middle: Tabbed panel (Lesson Notes, Resources, Q&A Discussion).
  - Bottom: Draggable modal bottom sheet hosting the course syllabus.
- **Sticky Bottom Action Bar**:
  - Anchored within the ergonomic thumb zone with `env(safe-area-inset-bottom)`.
  - Hosts dual actions: "تکمیل و درس بعدی" (Complete & Next) and previous lesson arrow.
- **Orientation Switching**: Rotating the device into landscape must immediately expand the player to full screen without restarting the stream buffer. Controls fade out after 3 seconds of inactivity.

### 1.3 Auto-Advance Protocol
- When a video stream finishes:
  1. An unobtrusive semi-transparent overlay card displays over the player.
  2. Shows the upcoming lesson title, duration, and an explicit **10-second countdown**.
  3. The learner can cancel the transition at any time via the "لغو" (Cancel) button or the `Escape` key.
  4. Never execute abrupt unannounced page reloads.

### 1.4 Synchronized Interactive Transcripts
- Educational videos with transcripts render an auto-scrolling textual companion.
- Sentences highlight in real time as the instructor speaks.
- Clicking any sentence automatically seeks the media player to that exact second.

---

## 2. Gamified Learning UX ("Living World Arcade")

The platform enforces the conceptual pedagogy: **Learning $\rightarrow$ Practice $\rightarrow$ Stabilization $\rightarrow$ Review $\rightarrow$ Mastery**.

### 2.1 Visual Roadmaps (Stepping Stones)
- Course lessons render as a vertical zigzag mountain path.
- Node States:
  - **Completed**: Filled emerald background with 1–3 gold stars.
  - **Active / Current**: Pulsing glow; mascot companion stands atop the stone.
  - **Locked**: Muted slate icon with tooltip showing prerequisite completion requirements.
  - **Boss Battle**: Distinctive hexagonal arena stone flanked by neon danger aura.

### 2.2 Companion Mascot Integration
- The mascot companion is docked on the interface, reacting to real performance metrics:
  - Encouraging commentary on quiz passing.
  - Gentle guidance when a student fails a concept twice.
- **Anti-Patterns Banned**:
  - No decorative confetti for routine actions (opening pages, sending messages).
  - No fake progress bars, fake streak counters, or deceptive unlock states.
  - Gold color (`#FFCB00`) is reserved strictly for real rewards, XP, and gems.

---

## 3. Feedback, Skeletons & State Resilience

1. **Optimistic Updates**:
   - Marking a lesson as completed, upvoting comments, or answering flashcard quizzes updates the UI instantly.
   - Failures trigger silent retries with an unobtrusive toast notification if synchronization ultimately fails.
2. **Skeleton Shimmer**:
   - Never use blank spinners for full-page loads.
   - Skeletons must mirror the target layout dimensions precisely (cards, title lines, buttons).
3. **Persian Error Feedback**:
   - Error messages must explain the failure in polite, clear Persian and offer an immediate recovery action (e.g., "اتصال اینترنت قطع شد. لطفاً دوباره تلاش کنید").

---

## 4. Accessibility Standards (WCAG 2.2 Level AA)

1. **Color Contrast**:
   - Body copy and labels: Minimum contrast ratio of $4.5:1$ against the background.
   - Graphical elements and large headings: Minimum contrast ratio of $3:1$.
2. **Touch Targets**:
   - All interactive controls on mobile must provide a minimum hit box of $48 \times 48\,\text{px}$ with at least $8\,\text{px}$ spacing between adjacent targets.
3. **Keyboard Navigability**:
   - Logical sequential tab stops across all inputs, sidebar links, and media controls.
   - Visual focus rings: 2px solid primary ring (`#0381fe` / `#2d38c8`) with high-contrast offset.
   - Modal bottom sheets and drawers must trap keyboard focus while open and close gracefully on `Escape`.
4. **Screen Reader Integration**:
   - Seekbar sliders declare `role="slider"` with dynamic `aria-valuetext` in Persian (e.g., `aria-valuetext="۳ دقیقه و ۱۰ ثانیه از ۸ دقیقه"`).
   - Dynamic status updates employ `role="status"` with `aria-live="polite"`.
