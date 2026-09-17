# Hostile UX & Architecture Critique: JAHAT Lesson Redesign

**Author:** Agent 11 — Independent Hostile Reviewer  
**Date:** September 2026  
**Scope:** Rigorous critical review of proposals from Agents 01 through 10. Identification of edge cases, overengineering, UX traps, and technical pitfalls.

---

## 1. Identified Contradictions & Overengineering

### 1.1 The "Too Many Tabs" Trap
- *Critique:* Agent 05 proposed 5 distinct tabs (Overview, Notes, Transcript, Resources, Discussion).
- *Risk:* On a laptop or tablet, a 5-tab bar becomes cramped in Persian (`توضیحات و مباحث`, `یادداشت‌های من`, `رونوشت متنی هوشمند`, `منابع و فایل‌های پیوست`, `پرسش و پاسخ`). It causes horizontal overflow or ugly text truncation.
- *Fix:* Condense tab labels into crisp 2-word labels (`توضیحات`, `یادداشت‌ها`, `رونوشت`, `پیوست‌ها`, `پرسش‌ها`). Keep icons beside text. Ensure the container has smooth horizontal scrolling with hidden scrollbars on small screens.

### 1.2 Over-zealous Video Auto-Advance
- *Critique:* Agents 01 and 04 praised auto-advancing after 10 seconds. But what if the lesson has attached homework or a vital summary in the description? If a student is writing a note at minute 14:29 and the video hits 14:30, an aggressive countdown overlay will block their active typing.
- *Fix:*
  1. If the user is actively focused on an `input` or `textarea` (such as adding a note or writing a question), PAUSE the auto-advance countdown immediately.
  2. The countdown overlay must be semi-transparent and easily dismissible by clicking anywhere outside or pressing Escape.

### 1.3 State Desynchronization Between Video and Transcript
- *Critique:* Coursera-style auto-scrolling transcripts can cause frantic layout jumping ("scroll fighting") if the user is manually scrolling the transcript while the video keeps forcing scroll position to the current second.
- *Fix:* Implement an "Auto-scroll" toggle (active by default). If the user manually scrolls the transcript panel, temporarily pause auto-scroll for 5 seconds or display a "بازگشت به زمان فعلی ویدیو" pill.

### 1.4 Mobile Bottom Sheet vs. Video Occlusion
- *Critique:* If the mobile Bottom Sheet opens to 90% screen height, the video player is hidden underneath. If the student selects a lesson, how do they know it started playing?
- *Fix:* When a lesson is clicked inside the mobile bottom sheet:
  1. Automatically dismiss the bottom sheet with a smooth slide-down animation.
  2. Scroll window to top (video stage).
  3. Load and play the new lesson immediately with visual loading indicator.

### 1.5 Database Dependency Traps
- *Critique:* Agent 05 assumed transcripts always exist. In reality, many existing courses in JAHAT do not yet have VTT or `TranscriptChunk` rows in PostgreSQL.
- *Fix:* If a lesson has no transcript chunks, render an elegant, friendly empty state: *"رونوشت متنی برای این جلسه آماده نشده است"* with an option to request transcription, rather than a broken or blank tab.

---

## 2. Verdict & Necessary Modifications Before Implementation

The overall direction is strong, but implementation must strictly respect:
1. **Defensive Tab Design:** Handle empty transcripts and missing attachments gracefully.
2. **Typing Protection:** Never steal focus or auto-advance while the learner is typing.
3. **Persian Typography Line-Height:** Enforce line-height 1.75 across all text blocks to prevent Vazirmatn dot overlap.
4. **Single Source of Truth for Progress:** Maintain an optimistic local state that cleanly merges with server responses without blinking.
