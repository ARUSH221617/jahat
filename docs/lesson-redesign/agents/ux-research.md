# UX Research: Modern LMS & Video Learning Experience Patterns

**Author:** Agent 01 — Senior UX Researcher (LMS / E-Learning)  
**Date:** September 2026  
**Scope:** Deep-dive analysis of industry-leading learning interfaces (Udemy, Coursera, Khan Academy, LinkedIn Learning, edX, YouTube Learning) with actionable design principles for JAHAT.

---

## 1. Executive Summary

Modern learning interfaces have evolved from passive video players embedded in generic CMS pages into specialized, high-focus cognitive environments. In e-learning, cognitive load management is paramount: any friction between the learner, the video stream, the curriculum progression, and supplementary knowledge tools (transcripts, notes, Q&A) directly correlates with course drop-off rates.

For JAHAT—an Iranian premier educational platform operating in an RTL Persian typography and cultural context—applying international best practices requires deliberate adaptation rather than naive copying. Specifically, media player playback and timeline semantics remain universally LTR, while content hierarchy, curriculum navigation, and macro progress meters must strictly align with Persian RTL reading flow.

---

## 2. Platform-by-Platform Pattern Deconstruction

### 2.1 Udemy
- **Pattern:** Collapsible Right-hand Curriculum Drawer with In-Player Focus Mode and Timestamped Personal Notes.
- **Why it works:** Learner attention remains undivided on the video canvas. The curriculum panel can be hidden to give the video 100% width. Timestamped notes let students capture momentary insights and jump back to exact frames instantly.
- **Problem Solved:** Context switching. Students don't need external note-taking tools or multiple browser tabs.
- **Weaknesses:** Information density in the curriculum accordion can feel overwhelming for long courses (50+ lessons); mobile web experience degrades into clumsy stacked scrolling.
- **Applicability to JAHAT:**
  - *Adopt:* Timestamped notes tied to video playback time (`currentTime`).
  - *Adopt:* Desktop collapsible sidebar that fluidly resizes the video stage without page reloads.
  - *Refine:* Persian line-height and typography in curriculum items need more vertical breathing room than Udemy's dense English layout.

### 2.2 Coursera
- **Pattern:** Interactive Synchronized Transcript with Instant Audio Scrubbing & Auto-scroll.
- **Why it works:** Dual-coding theory: reading while listening enhances retention, especially for technical or conceptually dense subjects. Clicking any sentence in the transcript seeks the video directly to that second.
- **Problem Solved:** Seeking accuracy. Scrubbing a 30-minute video via a tiny seekbar is imprecise; clicking a text paragraph is exact and intuitive.
- **Weaknesses:** Requires high-fidelity subtitle/VTT data; screen space competition between transcript and curriculum on standard 1080p displays.
- **Applicability to JAHAT:**
  - *Adopt:* Synchronized transcript tab with keyword search and one-click jump-to-time. JAHAT already has `TranscriptChunk` in Prisma schema with `startSecond` and `text`.
  - *Caution:* Ensure RTL text direction with inline LTR code/English term isolation (`<bdi>`).

### 2.3 Khan Academy
- **Pattern:** Mastery-based Minimalist Layout with Zero Distraction and Scratchpad/Quiz Breakouts.
- **Why it works:** Extreme focus. Strips away all chrome, navigation bars, and marketing elements during active study. Clear visual gamification of mastery status.
- **Problem Solved:** Cognitive overload and task avoidance among K-12 and university students.
- **Weaknesses:** Lacks advanced peer Q&A and instructor engagement inside the lesson viewport.
- **Applicability to JAHAT:**
  - *Adopt:* Distraction-free Theater/Focus Mode that dims or collapses top navigations and focuses on the video canvas.
  - *Adopt:* Clear distinction between video lessons, exercises, and checkpoint quizzes.

### 2.4 LinkedIn Learning
- **Pattern:** Multi-Tab Integrated Panel (Overview, Q&A, Notebook, Transcript, Certificates) with 3-second gentle auto-advance.
- **Why it works:** Unified workspace beneath the player where all lesson meta-tools reside without displacing the video player from the top fold.
- **Problem Solved:** Fragmentation of learning artifacts.
- **Weaknesses:** The player can feel cramped on 13-inch laptop displays when both sidebar and bottom tabs are expanded.
- **Applicability to JAHAT:**
  - *Adopt:* Tabbed sub-viewport under video stage (Overview, Resources, Transcript, Notes, Q&A).
  - *Adopt:* Non-intrusive auto-advance with clear visual countdown and instant cancel button.

### 2.5 edX
- **Pattern:** Horizontal Milestone Breadcrumb Sequence above the player with Section Bookmarks.
- **Why it works:** Learners always know where they are in a multi-step sequence (Video 1 → Video 2 → Quiz → Reading).
- **Problem Solved:** Spatial disorientation within complex modules.
- **Weaknesses:** Horizontal breadcrumbs fail on small screens or long chapter titles; requires complex truncation.
- **Applicability to JAHAT:**
  - *Adopt:* Compact breadcrumb showing Chapter Title and Lesson Index (`جلسه ۳ از ۱۲`) above the lesson headline, keeping the global curriculum in the collapsible drawer.

### 2.6 YouTube Learning / Cinema UX
- **Pattern:** Theater Mode, Picture-in-Picture (PiP), Ambient Backlight Mode, and Global Keyboard Shortcuts (J/K/L, Space, M, F).
- **Why it works:** Millions of users already have ingrained muscle memory for YouTube player ergonomics.
- **Problem Solved:** Re-learning video playback controls.
- **Weaknesses:** YouTube is entertainment-first, lacking course progression states and academic resource downloads.
- **Applicability to JAHAT:**
  - *Adopt:* Standard keyboard shortcuts (Space/K for Play/Pause, J/L or Left/Right arrows for 10s skip, F for Fullscreen, M for Mute, Esc for closing drawers/focus mode).
  - *Adopt:* Theater mode toggle expanding player to full container width while pushing curriculum below or into a slide-over.

---

## 3. Core UX Principles for JAHAT Lesson Redesign

1. **The 5-Second Cognitive Rule:**
   Within five seconds of entering any lesson page, the learner must unambiguously comprehend:
   - Exactly which chapter and lesson they are currently in.
   - Their previous progress (where they left off).
   - What single next action to take (e.g. "ادامه تماشا از دقیقه ۴:۱۵" or "شروع درس بعدی").

2. **The Media Player RTL Exemption:**
   In RTL Persian interfaces, the video seekbar, time display (`02:15 / 14:30`), volume slider, and playback controls must strictly remain LTR. Time flows from left to right universally in physical and digital media. Inverting playback controls creates acute cognitive dissonance. However, course completion bars, curriculum lists, and text typography must follow natural RTL flow.

3. **Persistent Learning Continuity:**
   The interface must remember the learner's playback position to the second and auto-save via debounced beacon/API calls (`/api/user/progress`).

4. **Gentle, Transparent Auto-Progression:**
   Upon video completion, display an overlay card on the video stage with a 10-second countdown, next lesson preview, and an explicit "لغو خودکار" (Cancel) button and "هم‌اکنون مشاهده کنید" (Watch Now) button.

5. **Ergonomic Thumb-Zone Navigation on Mobile:**
   On screens under 768px, video anchors to the top with a 16:9 aspect ratio, while curriculum and secondary actions are accessible via an ergonomic Bottom Sheet and sticky bottom action bar.
