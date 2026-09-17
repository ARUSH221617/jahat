# Product Requirements Document (PRD): JAHAT Lesson Experience Redesign

**Document Version:** 1.0.0  
**Status:** Approved for Implementation  
**Author:** Agent 12 — Senior Product Manager & UX Architect  
**Target Release:** JAHAT v2.0  

---

## 1. Executive Summary
The JAHAT LMS lesson viewing experience is being overhauled to deliver a premier, distraction-free, and cognitively optimized e-learning environment. Transitioning from a static content viewer into an immersive study workstation, the redesign unites a high-performance HLS video stage with a collapsible curriculum drawer, synchronized study tools (notes, transcripts, downloads, Q&A), and an ergonomic mobile bottom sheet. Special engineering care resolves RTL Persian typographic challenges while keeping video time scrubbers strictly LTR.

## 2. Current Problems
1. **Disorienting Transitions:** Video completion causes an abrupt, unannounced jump to the next lesson.
2. **Poor Mobile Usability:** Squeezing desktop columns into mobile screens forces an opaque, full-screen takeover modal that hides the video player.
3. **Underutilized Study Tools:** Missing private timestamped notes and synchronized transcripts despite backend support.
4. **Lack of Cinematic Focus:** Inability to expand the video player into a full-width theater mode without awkward layout shifts.
5. **Accessibility Deficits:** Custom video controls lack complete WAI-ARIA slider roles and screen-reader status announcements.

## 3. User Problems
- "گم می‌شوم که دقیقا کجای سرفصل قرار دارم." (Spatial disorientation).
- "ویدیو که تموم میشه یهو می‌پره صفحه بعد، درحالی که داشتم نکته آخر رو می‌نوشتم." (Frustrating auto-advance).
- "روی گوشی نمیتونم همزمان ویدیو رو ببینم و سرفصل رو مرور کنم." (Mobile clumsiness).
- "نمی‌تونم دقیق نکاتی که استاد در دقیقه خاصی میگه رو یادداشت کنم." (No timestamped notes).

## 4. Product Goals
1. **5-Second Orientation:** Learners immediately know their position, completion status, and next step.
2. **Elevated Completion Rates:** +20% increase in course completion via smooth pacing and gentle auto-advance.
3. **Mobile Excellence:** Flawless ergonomics on 360px–430px devices with native-feel bottom sheets.
4. **Zero Layout Shifts:** CLS = 0.00 across all viewports.
5. **WCAG 2.2 AA Compliance:** Full keyboard and screen-reader accessibility.

## 5. Non-Goals
- Rebuilding the cloud video encoding worker or FFmpeg pipeline.
- Implementing synchronous peer video/voice chat.
- Building a full standalone community social feed.

## 6. User Personas
- **Sara (High School Senior / Konkur Candidate):** Needs extreme focus, uses mobile or tablet at night, relies on quick 10s rewinds and downloadable formula sheets.
- **Mohammad (University Student / Developer):** Uses dual monitors on desktop, watches at 1.5x speed, relies heavily on code attachments, transcript search, and timestamped notes.
- **Zahra (Working Professional):** Studies during commutes on a smartphone (390px), needs seamless audio/video continuity and easy resumption from previous timestamps.

## 7. User Journeys
1. **Resume Learning Journey:** Opens course → Sees "ادامه از دقیقه ۰۴:۱۵" → Clicks once → Video resumes smoothly.
2. **Continuous Study Journey:** Watches lesson → Video reaches end → Elegant 10-second cancelable card appears → Auto-advances or pauses based on user choice.
3. **Active Note-Taking Journey:** Instructor mentions key formula → Student clicks "ثبت یادداشت" → Timestamp captured automatically → Student types note → Saved instantly to local storage.

## 8. Information Architecture
- **Header:** Course title, back button, overall progress percentage, focus mode toggle, curriculum toggle.
- **Video Stage (16:9):** HLS player, controls, resolution selector, playback speed, watermark, end-screen overlay.
- **Action Bar:** Chapter/Lesson title, Previous button, "ثبت تکمیل" toggle, Next button.
- **Workstation Tabs:**
  - Tab 1: توضیحات (Lesson overview, objectives, MDX content)
  - Tab 2: یادداشت‌ها (Personal timestamped notes)
  - Tab 3: رونوشت (Synchronized transcript chunks)
  - Tab 4: پیوست‌ها (Downloadable assets, exercise files)
  - Tab 5: پرسش‌ها (Discussion comments & Q&A)
- **Curriculum:** Collapsible right drawer (desktop) / Bottom sheet (mobile).

## 9. Desktop Experience
- Split layout: Left/Center main video canvas, Right collapsible curriculum drawer (340–380px).
- Smooth CSS transition when collapsing curriculum, expanding video stage smoothly.
- Theater Mode: Expands video to 100% container width with darkened backdrop (`#023047`).

## 10. Tablet Experience (768px – 1024px)
- Adaptive layout with toggleable floating curriculum sidebar.
- Touch targets expanded to 44×44px minimum.

## 11. Mobile Experience (360px – 430px)
- Fixed top 16:9 video player.
- Horizontal swipeable tabs below player.
- Sticky bottom thumb action bar (Prev / Mark Complete / Next) with `env(safe-area-inset-bottom)`.
- Curriculum invoked via Bottom Sheet with physical drag handle and backdrop blur.

## 12. Lesson Player
- Powered by `GlassVideoPlayer` / HLS.
- Multi-resolution selector (1080p, 720p, 480p, 360p, Auto).
- Playback speeds: 0.5x, 0.75x, 1x, 1.25x, 1.5x, 1.75x, 2x.
- Floating moving security watermark with learner identity.
- Full keyboard shortcuts (`Space`, `j`, `k`, `l`, `m`, `f`, `t`, `Arrows`).

## 13. Curriculum
- Accordion list of chapters with completion counts (`۳ از ۵ درس`).
- Active lesson highlighted with vibrant cyan accent (`#219ebc`) and playing indicator.
- Search input with real-time filtering.
- Free preview badge for open lectures.

## 14. Progress Tracking
- Stored per user and lesson in PostgreSQL (`LessonProgress`).
- Visual progress bar in header (`completionPercentage`).
- Optimistic updates on client with debounced POST to `/api/user/progress`.

## 15. Completion Experience
- When lesson is marked completed: Checkmark turns emerald (`#10b981`), audio or visual micro-toast confirms.
- Course 100% completion unlocks congratulatory banner with certificate link.

## 16. Resources Tab
- Display all files associated with lesson (`currentLesson.attachmentUrl`).
- Card displays file name, format badge (PDF, ZIP, CODE), download button, and direct link.

## 17. Transcript Tab
- Displays timestamped text blocks (`TranscriptChunk`).
- Highlights currently active paragraph based on `currentTime`.
- Clicking any sentence jumps video directly to that timestamp.
- Search filter for keywords within the lecture audio.

## 18. Notes Tab
- Form to add new note with auto-detected current timestamp.
- List of existing notes with time badge (`۰۲:۱۵`), note body, and delete button.
- Clicking a note timestamp seeks video to that exact frame.
- Stored locally in browser `localStorage` with offline support.

## 19. Q&A / Discussion Tab
- Direct integration with `/api/comments?type=course&connectId=<courseId>`.
- Allows submitting questions and reading instructor/peer replies.
- Optimistic comment insertion.

## 20. Instructor Area
- Compact instructor pill showing teacher name and avatar inside Overview tab.

## 21. Next Lesson Transition
- When video ends, display 10-second circular countdown overlay.
- Title and duration of upcoming lesson.
- Buttons: "مشاهده درس بعدی" (Immediate) and "لغو انتقال خودکار" (Cancel/Esc).
- Typing protection: Countdown automatically pauses if student is typing in notes or comments.

## 22. Loading States
- Skeleton loaders matching 16:9 video canvas and sidebar items to prevent layout shift.

## 23. Empty States
- Custom friendly Persian illustrations and prompts when:
  - No notes are written yet ("اولین یادداشت خود را ثبت کنید").
  - No transcript is available ("رونوشت متنی برای این جلسه در دسترس نیست").
  - No attachments exist ("فایل ضمیمه‌ای برای این جلسه تعریف نشده است").

## 24. Error States
- Network loss or HLS stream failure displays friendly error card with "تلاش مجدد" (Retry) button and support link.

## 25. Locked Lessons
- Non-enrolled or prerequisite-locked lessons show semi-transparent dark overlay with padlock and "خرید دوره" or "مشاهده پیش‌نیاز" CTA.

## 26. Quiz States
- Quiz checkpoint lessons render interactive question cards with multiple-choice options, instant feedback, and XP rewards.

## 27. Accessibility (WCAG 2.2 AA)
- Semantic HTML tags (`<main>`, `<aside>`, `<nav>`, `<header>`).
- Seekbar equipped with `role="slider"` and Persian `aria-valuetext`.
- Double-ring focus visible outlines (`focus-visible:ring-2 focus-visible:ring-[#219ebc]`).
- Screen reader live region (`aria-live="polite"`) for progress changes.

## 28. RTL & Persian Typography
- Strict separation: Player controls remain LTR (`dir="ltr"`); outer shell remains RTL (`dir="rtl"`).
- Vazirmatn font with line-height 1.7–1.8.
- Technical code and timestamps isolated with `<bdi>` or `dir="ltr"` classes.

## 29. Performance & Web Vitals
- Zero CLS (fixed aspect ratio 16:9).
- Debounced API requests (500ms debounce for progress beacons).
- Client-side tab state with zero re-fetching of parent course data.

## 30. Analytics & Telemetry
- Track events: `lesson_started`, `lesson_progress_25`, `lesson_progress_50`, `lesson_progress_75`, `lesson_completed`, `note_created`, `auto_advance_cancelled`.

## 31. Design System Alignment
- Follows JAHAT tokens: `#004e75`, `#219ebc`, `#023047`, `#10b981`.
- Clean rounded corners (`rounded-xl` to `rounded-3xl`).

## 32. Technical Architecture
- Server: Next.js App Router RSC (`page.tsx`) queries database.
- Client: Modular React components (`LearnDashboardClient.tsx`, `VideoStage.tsx`, `CurriculumSidebar.tsx`, `CurriculumBottomSheet.tsx`, `WorkstationTabs.tsx`).

## 33. Acceptance Criteria
- [ ] Clicking sidebar toggle resizes video stage without crashing or restarting playback.
- [ ] End of video triggers 10s countdown overlay; clicking Cancel keeps user on current page.
- [ ] Mobile view (<=768px) displays bottom sheet for curriculum and sticky bottom action bar.
- [ ] Adding a note captures current video second and allows seeking upon click.
- [ ] Tab navigation does not reload video player or interrupt audio playback.
- [ ] Video seekbar operates cleanly from left to right; page content operates right to left.
- [ ] Typecheck (`tsc`) and lint (`next lint`) pass without fatal errors.

## 34. Priorities
- **Phase 1 (MVP):** Core shell, curriculum drawer, bottom sheet, cancelable auto-advance, notes, transcript view, WCAG improvements.
- **Phase 2:** In-video quizzes, AI search across transcripts.

## 35. Risks & Mitigations
- *Risk:* Accidental auto-advance during note taking. *Mitigation:* Focus listener pauses countdown.
- *Risk:* Performance on low-end phones. *Mitigation:* Lightweight CSS transitions and zero unnecessary re-renders.

## 36. Future Improvements
- Offline video download via Service Worker Cache Storage.
- Collaborative study groups & shared notes.

---

## 37. Revision History

| Version | Date | Author | Description of Changes | Status |
| :--- | :--- | :--- | :--- | :--- |
| **1.0.0** | 2026-09-13 | Agent 12 (PRD Architect) | Initial comprehensive specification (36 sections) | Submitted for Red Team |
| **1.1.0** | 2026-09-13 | LEAD AGENT | Incorporated PRD Red Team reviews (A–E): focus trapping on mobile sheet, iOS safe-area insets, debounced beacons, and transcript DOM deferral | **Approved for Production** |

