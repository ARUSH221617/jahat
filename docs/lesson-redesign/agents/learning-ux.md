# Learning UX: Cognitive Ergonomics & Learner Psychology

**Author:** Agent 04 — Learning Experience Designer  
**Date:** September 2026  
**Scope:** Cognitive load theory, attention conservation, learning continuity, and interaction pacing for JAHAT.

---

## 1. Cognitive Foundation: The 5-Second Orientation Rule

When a learner opens a lesson page, their cognitive reserve is limited. If mental energy is spent searching for where they are, deciphering whether a lesson was watched, or finding the play button, available bandwidth for encoding educational concepts drops precipitously (Sweller’s Cognitive Load Theory).

### The Three Inviolable Truths in the First 5 Seconds:
Within the first 5 seconds of viewport landing, the JAHAT interface must communicate:
1. **Precise Spatial Orientation:**
   "کجای دوره هستم؟" (Which Chapter and Lesson number in the sequential curriculum).
2. **Temporal Continuity:**
   "تا کجا پیش رفته‌ام؟" (Exact previous completion status + resume timestamp with a single-click resumption banner).
3. **Immediate Next Action:**
   "قدم بعدی من چیست؟" (Clear, unambiguous primary call-to-action: e.g. Play video, continue from minute 04:12, or submit quiz).

---

## 2. What the Student Must Always Understand

At any moment during a study session, the interface must provide passive ambient awareness without requiring clicks:
- **Active Progress Trajectory:**
  Percentage of the course completed, current chapter completion (`۳ از ۷ جلسه تکمیل شده`), and time investment remaining.
- **Audio-Visual Context:**
  Current topic sub-heading, instructor voice clarity, and video resolution status.
- **Save Status:**
  Confirmation that their progress, notes, and quiz answers are automatically securely saved ("ذخیره شد").

---

## 3. Actions That Must Never Be Difficult to Discover

1. **Play / Pause & 10s Time Jumps:**
   Instant click anywhere on the video canvas or pressing Space / Arrow keys.
2. **Next Lesson / Previous Lesson Navigation:**
   Prominently anchored both below the video stage on desktop and in the sticky bottom thumb-bar on mobile.
3. **Mark as Complete Toggle:**
   Always visible, with instantaneous optimistic UI feedback (check icon + green accent).
4. **Accessing Curriculum Syllabus:**
   A single-click floating/sidebar toggle that slides in the syllabus without resetting the playing video.
5. **Capturing a Quick Note:**
   A one-tap "ثبت یادداشت در زمان فعلی" button capturing `currentTime`.

---

## 4. Interaction Pacing & State Transitions

### 4.1 Resuming vs Fresh Start
- If `currentTime > 30 seconds` and `< (duration - 30 seconds)`:
  Display an ambient resume pill over the video poster:
  *"ادامه از دقیقه ۰۴:۱۵"* with a play icon and an adjacent *"شروع از ابتدا"*.

### 4.2 The Video Completion Transition (The "Gentle Handoff")
- **The Problem:** Abruptly dumping the learner into the next lesson causes frustration if they wanted to review the summary slide.
- **The Solution (The 10-Second Cancelable Overlay):**
  1. At video end, render an elegant semi-transparent dark overlay card on the video stage.
  2. Card displays:
     - Badge: "درس با موفقیت تکمیل شد" with checkmark.
     - Title of next lesson: "درس بعدی: تحلیل تکنیکال نمودارهای شمعی (۱۸ دقیقه)".
     - Circular animated countdown timer: 10, 9, 8...
     - Action buttons: "مشاهده درس بعدی (الان)" (Primary) and "لغو انتقال خودکار" (Secondary / Esc key).
  3. If user presses Esc or clicks Cancel, overlay transitions to a review screen with "پخش مجدد" (Replay) and "ثبت یادداشت نهایی".

### 4.3 Distraction Management & Focus Mode
- Learners studying for university entrance exams (Konkur) or technical certification require unbroken concentration.
- **Focus Mode:** Strips out global navigation, secondary badges, and shrinks ancillary tools into an on-demand slide-over, expanding the video canvas to 100% viewport width with a cinematic dark background (`#0b0f19`).
