# Synthesis Gate: JAHAT Lesson Experience Redesign

**Author:** LEAD AGENT  
**Date:** September 2026  
**Status:** Gate Passed — Moving to PRD Red Team & Visual Design  

---

## 1. Major Findings Across Swarm Agents

1. **Cognitive Resumption is Missing:**
   The current system captures progress in the database (`LessonProgress.currentTime`), but does not offer the learner a simple one-click way to resume from their previous timestamp.
2. **Abrupt Video Transitions Hurt Retention:**
   Advancing immediately to the next lesson upon video end causes cognitive disorientation. An elegant 10-second cancelable overlay card is an essential improvement.
3. **Persian / RTL Separation Rule:**
   The player controls and seekbar MUST remain LTR. Mirroring the seekbar causes inverted time intuition. The page chrome, curriculum, and body text MUST follow RTL logical properties.
4. **Mobile UX Requires Bottom Sheet & Sticky Thumb Bar:**
   The current mobile menu covers 100% of the screen and breaks video continuity. Replacing it with an accessible Bottom Sheet and sticky bottom action bar transforms mobile usability.
5. **Untapped Core Assets:**
   `TranscriptChunk` and `attachmentUrl` exist in the database and models, but were underrepresented in the frontend experience.

---

## 2. Conflicts & Reconciled Decisions

### Conflict 1: Tab Density vs. Screen Real Estate
- *Agent 05 (IA)* proposed 5 large tabs with verbose Persian titles.
- *Agent 11 (UX Critic)* flagged horizontal scrolling overflow and text clipping on laptops.
- *Final Decision:* Condense tab titles to single/double words (`توضیحات`, `یادداشت‌ها`, `رونوشت`, `پیوست‌ها`, `پرسش‌ها`) with icons, housed in a sleek horizontal scrollable pill bar with hidden scrollbars.

### Conflict 2: Auto-Advance vs. Active User Input
- *Agent 04 (Learning UX)* wanted automatic progression after 10 seconds.
- *Agent 11 (UX Critic)* pointed out that if a user is typing a note or a question at video end, auto-advancing would erase their work.
- *Final Decision:* Automatically pause the auto-advance countdown if any `input` or `textarea` element is active/focused. Provide an explicit "لغو" button and allow `Escape` to dismiss.

### Conflict 3: Transcript Auto-Scroll vs. User Manual Scroll
- *Agent 01 (Research)* praised Coursera's auto-scroll transcript.
- *Agent 11 (Critic)* warned of "scroll fighting" when the user tries to scroll up while the video pulls it down.
- *Final Decision:* Pause auto-scroll when user manually scrolls, and render a small floating "همگام‌سازی با ویدیو" button.

---

## 3. Rejected Ideas
- **Rejected:** Standalone social timeline inside the learning page (distracting, outside educational focus).
- **Rejected:** Real-time WebRTC live video features (out of scope for recorded lesson playback).
- **Rejected:** Mirroring video player seekbar from right-to-left (violates international mental model of media playback).

---

## 4. Implementation Priorities
1. **P0 (Day 1 Core):**
   - Video stage with LTR controls and 10s cancelable countdown overlay.
   - Collapsible desktop curriculum drawer + Theater mode.
   - Mobile Bottom Sheet with drag handle & sticky bottom thumb bar.
   - Timestamped personal notes with jump-to-time.
   - Transcript tab with search and time jump.
   - Accessible WCAG 2.2 seekbar with Persian ARIA text.
2. **P1 (Day 2 Polish):**
   - Direct download resources tab.
   - Contextual Q&A comments tab.
   - Resume banner ("ادامه از دقیقه ۰۴:۱۵").
