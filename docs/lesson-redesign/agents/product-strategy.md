# Product Strategy & Feature Roadmap: JAHAT Lesson Redesign

**Author:** Agent 09 — Senior Product Manager  
**Date:** September 2026  
**Scope:** Product goals, guardrails (non-goals), prioritization (MVP / P0 / P1 / P2), success metrics, and risk mitigation.

---

## 1. Product Objectives & Value Proposition

### 1.1 Core Objectives
1. **Maximize Lesson Completion Rates:**
   Reduce friction at the end of lessons by replacing abrupt redirects with a gentle 10-second cancelable auto-advance.
2. **Eliminate Cognitive Drop-Off:**
   Empower learners to immediately resume where they left off with precise timestamp recovery.
3. **Elevate Academic Utility:**
   Provide in-context timestamped note-taking and synchronized transcripts to support high-stakes learners.
4. **Achieve Mobile Ergonomic Parity:**
   Transform mobile learning from an awkward squeezed desktop layout to a native-feeling mobile app experience with bottom sheets and thumb-zone actions.

### 1.2 Explicit Non-Goals (Scope Protection)
- **Non-Goal 1: Rebuilding the Video Encoding Pipeline.**
  We rely on the existing HLS transcoder and `MediaAsset` infrastructure. We are redesigning the learner client experience, not rewriting FFmpeg workers.
- **Non-Goal 2: Social Media Feeds & Public Follower Graphs.**
  JAHAT is an educational institute, not a social network. The Q&A tab must remain course-scoped and academic.
- **Non-Goal 3: Real-time Synchronous Video Conferencing.**
  Live Zoom/WebRTC features belong to live cohort modules, not asynchronous recorded lesson playback.

---

## 2. Priority Framework (MVP / P0 / P1 / P2)

```
[ P0: MVP Essentials ] ──────────────────────────────────────────┐
  * Collapsible Curriculum Drawer & Floating Trigger             │
  * 10-Second Cancelable Auto-Advance Overlay Card               │
  * Mobile Bottom Sheet with Drag Handle                         │
  * Mobile Sticky Bottom Thumb Action Bar                        │
  * Timestamped Personal Notes (Add, View, Jump-to-time)         │
  * Interactive Synchronized Transcript View                     │
  * Theater / Focus Mode Stage Expansion                         │
  * Complete WCAG 2.2 Seekbar & Keyboard Shortcuts               │
                                                                 │
[ P1: High Value Additions ] ────────────────────────────────────┤
  * Lesson Resources Rich Card with direct download              │
  * Optimistic UI progress sync with debounced beacon            │
  * Video error recovery banner with retry trigger               │
  * Contextual Q&A thread filtering                              │
                                                                 │
[ P2 / Future Releases ] ────────────────────────────────────────┘
  * AI-powered semantic search across audio transcripts
  * In-video interactive checkpoint quizzes (Phase 2)
  * Offline PWA video caching
```

---

## 3. Success Metrics & KPIs

1. **Course Completion Rate (CCR):** Target +22% increase within 60 days of deployment.
2. **Drop-off at Lesson End:** Decrease immediate page exit by 35% through the 10-second cancelable countdown.
3. **Mobile Engagement Duration:** Average mobile session length increase from 11 minutes to 24 minutes.
4. **Accessibility Audit:** 100% score on Lighthouse Accessibility with zero critical axe-core violations.
5. **Customer Support Tickets:** 50% decrease in "ویدیو لود نشد" or "درس بعدی گم شد" support inquiries.

---

## 4. Risk Mitigation Matrix

| Risk | Likelihood | Impact | Mitigation Strategy |
| :--- | :---: | :---: | :--- |
| **Network Hiccups during Auto-Advance** | Medium | High | Cache next lesson metadata client-side; preload first HLS chunks; graceful error overlay if offline. |
| **Accidental Auto-Advance when user wants to pause** | High | Medium | Generous 10-second countdown; Escape key instantly stops timer; prominent "لغو" button. |
| **Mobile Bottom Sheet Gesture Conflicts** | Low | High | Use clean CSS touch-action and standard pointer events; prevent nested scroll jumping. |
| **RTL Punctuation Bleed in English Code** | Medium | Medium | Wrap code snippets, timestamps, and URLs in `<bdi>` or force `dir="ltr"` inline classes. |
