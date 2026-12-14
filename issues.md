# Jahat Webapp QA Issues

> **Environment:** Local `core-api` (`http://localhost:3001`), Flutter Web (`http://localhost:8080`), Next.js Web (`http://localhost:3000`), freshly seeded local PostgreSQL database.
>
> **Coverage:**
> - **Flutter Web (`http://localhost:8080`):** Unauthenticated flows (Welcome, Login, Sign-up redirect) and authenticated flows (Dashboard, Notifications, Roadmap/Skill Tree, Chat/AI Assistant, Companion/Gamification, Leaderboard, Profile/Achievements, Settings & Subpages).
> - **Next.js Web (`http://localhost:3000`):** Unauthenticated/public flows (`/`, `/courses`, `/courses/web-design-programming-course`, `/cart`, `/blog`, `/blog/...`, `/about`, `/register`, `/login`) and auth-redirect checks (`/dashboard`, `/admin`). Authenticated Next.js `/dashboard` and `/admin` flows remain untested (separate NextAuth session).

---

## 1. Critical & High-Severity Issues

### [CRIT-01] Roadmap Rive Nodes Are Invisible on Flutter Web (`http://localhost:8080/#/roadmap`)
- **Area:** Flutter Web — Roadmap / Skill Tree
- **Observation:** Although `.riv` / `.wasm` assets (`play.riv`, `lock.riv`, etc.) and `GET /api/v1/roadmap/progress` return HTTP `200`, none of the Rive node icons render visibly on CanvasKit/web. Only the purple zigzag path, dark node labels, and yellow `"شروع کن!"` pill appear.

### [CRIT-02] Roadmap Nodes, Pan, and Zoom Are Unresponsive (`http://localhost:8080/#/roadmap`)
- **Area:** Flutter Web — Roadmap / Skill Tree
- **Observation:** Clicking the unlocked node position (`ردیف میانی کیبورد`), the `"شروع کن!"` pill, or node labels on `دوره تخصصی تایپ دهانگشتی سریع` does not open any lesson, video, quiz, task checklist, or consultation sheet. Drag-pan and wheel-zoom also had no effect. (Because nodes could not be opened, in-app lesson playback/quizzes/comments could not be reached via the Roadmap.)

### [HIGH-01] `GET /api/v1/exams` Returns HTTP `404` on Every Profile Visit (`http://localhost:8080/#/profile`)
- **Area:** Flutter Web + `core-api` — Profile / KPIs
- **Observation:** Loading `#/profile` (or clicking `اطلاعات من` in the user dropdown) fires **2x** `GET http://localhost:3001/api/v1/exams` requests, both failing with **HTTP `404 Not Found`**.

### [HIGH-02] Blank Rank 1 (`شما`) Card on Leaderboard (`برترین‌ها`)
- **Area:** Flutter Web — Leaderboard
- **Observation:** Opening `برترین‌ها` from Dashboard renders the podium and ranked rows, but the Rank 1 (`شما`) highlight card directly below the podium is completely blank (empty lavender bar with no visible text).
- **Additional Leaderboard Issues:**
  - Fires no leaderboard API request (appears mocked/client-side).
  - Leaves URL at `#/dashboard` and has no back button in the header (still shows the Jahat logo).
  - Clicking `"کل دوره"` did not switch the active tab underline away from `"هفتگی"`.

### [HIGH-03] Direct Navigation / Reload on `#/dashboard` Redirects to Welcome Screen
- **Area:** Flutter Web — Auth / Routing
- **Observation:** Navigating directly to `http://localhost:8080/#/dashboard` in a new/reloaded tab redirects back to `/` (Welcome screen) even though `GET http://localhost:3001/api/v1/auth/session` returns HTTP `200`.

### [HIGH-04] Sample HLS Video on Next.js Landing Page Returns `404` Without Error UI (`http://localhost:3000/`)
- **Area:** Next.js Web — Landing Page ("نمونه تدریس رایگان")
- **Observation:** `GET /api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8` returns HTTP `404`. Clicking play leaves the player stuck at `0:00 / 25:00` with no error message or retry UI.

### [HIGH-05] Hodhod Mascot Animation Crashes / Glitches After Click on Welcome & Login Pages (`http://localhost:8080/`)
- **Area:** Flutter Web — Welcome (`/#/welcome`, `/`) & Login (`/#/login`)
- **Reported:** Clicking the interactive Hodhod mascot (`HodhodAnimationWidget`) on the Welcome and Login pages causes the animation to appear to crash.
- **Code Context:** Both `apps/jahat_app/lib/pages/welcome.dart` (`L104`) and `apps/jahat_app/lib/pages/login.dart` (`L298`) trigger `_hodhodController.react(...)` (`HodhodPose.jump` + particle burst). In `apps/jahat_app/lib/widgets/hodhod/hodhod_animation.dart`, `_onControllerUpdate()` calls `_spawnParticles()` once for `burstTrigger` and a second time inside `_setPose(HodhodPose.jump)`, while switching to `HodhodPose.jump` also mounts `HodhodSvgLayers.confetti` and fires Rive state-machine inputs (`_syncRivePose`).

---

## 2. Medium-Severity Issues

### [MED-01] Floating Hodhod Mascot Overlaps Content Across Nearly Every Screen (`http://localhost:8080`)
- **Area:** Flutter Web — Global Shell / Overlay
- **Observation:** The floating Hodhod button at bottom-left (`(48, 595)` at `1036x722`) overlaps:
  - Left edge of Weekly Study Stats card (`#/dashboard`)
  - Timestamp `۲۳:۱۰` of the 6th chat room (`#/chat`)
  - `XP 280 / 600` badge and `"نوازش و نشاط"` button (`#/gamification`)
  - Rank 3/5 XP pills (Leaderboard)
- **Additional Bug:** Clicking the mascot immediately tries to start microphone recording and shows a red SnackBar error (`خطا در شروع ضبط صدا.`) with no graceful fallback when mic access is unavailable.

### [MED-02] Bottom Navigation Bar Clips Content & Bleeds Background (`http://localhost:8080`)
- **Area:** Flutter Web — Global Layout / Viewport `1036x722`
- **Observations:**
  - `#/dashboard`: Quick Access grid cards have an oversized aspect ratio with excess whitespace, leave the 4th cell empty in a 2x2 grid (3 cards), and clip behind the curved bottom navigation bar before scrolling.
  - `#/roadmap`: Light-blue background bleeds under the curved bottom navigation bar cutout.
  - `#/gamification`: At max scroll, `"شخصی‌سازی ظاهر و اکسسوری‌ها"` remains partially clipped behind the bottom nav bar.
  - `#/settings` (Chat Settings): At max scroll, the `"اندازه متن پیام‌ها"` slider is partially clipped behind the bottom nav bar.

### [MED-03] Broken / Unresponsive Header Back Navigation on Subpages (`http://localhost:8080`)
- **Area:** Flutter Web — Notifications & Settings Subpages
- **Observations:**
  - `#/notifications`: Uses a left-pointing `<` icon on the top-right, displays a stray `"۰"` text below the top-left header, and clicking the back button did not navigate back.
  - `#/settings` subpages (`تنظیمات گفتگو`, `مدیریت دانلودها و پخش آفلاین`): Opening subpages keeps the URL at `#/settings`, and clicking the top-right `>` back button did not return to `#/settings` (browser `goBack()` was required).
  - **Inconsistent Back Icons:** `#/chat` uses `→` on the right, `#/notifications` uses `<`, and `#/settings` / `#/profile` use `>`.

### [MED-04] Companion Stage Regression Glitch After Interaction (`http://localhost:8080/#/gamification`)
- **Area:** Flutter Web — Companion / Gamification
- **Observation:** Immediately after `POST /api/v1/gamification/pet/interact` (`نوازش و نشاط`, `200 OK`), the growth stage label in the background flipped from `نوجوان` to `نوزاد` (while `#/dashboard` continued to show `جهت‌یار نوجوان`).

### [MED-05] Aborted `roadmap/progress` Requests on Course Switch (`http://localhost:8080/#/roadmap`)
- **Area:** Flutter Web — Roadmap
- **Observation:** Switching courses in the Roadmap dropdown fired 2 aborted (`status: 0`) `GET /api/v1/roadmap/progress` requests before the final `200`.

### [MED-06] Sign-Up (`ثبت نام`) Opens External `localhost:3000/register` Popup (`http://localhost:8080/`)
- **Area:** Flutter Web — Onboarding
- **Observation:** Clicking **ثبت نام** opens a popup to `http://localhost:3000/register`. If `@jahat/web` is not running on port `3000`, the popup renders completely blank (`<html><head></head><body></body></html>`) with no fallback or error handling.

### [MED-07] Unauthenticated `401` API Calls on Next.js Course Detail (`http://localhost:3000/courses/...`)
- **Area:** Next.js Web — Course Detail
- **Observation:** Opening `/courses/web-design-programming-course` while logged out fires `GET /api/user/courses` twice, both returning HTTP `401`.

### [MED-08] Missing / Broken Images on Next.js Web (`http://localhost:3000`)
- **Area:** Next.js Web — `/`, `/courses/...`, `/blog`
- **Observations:**
  - Landing page (`/`) has 2 empty `<img>` tags (`src=""`, `alt=""`), and multiple course cards reuse `/images/hero.png`.
  - Course detail (`/courses/...`) triggers a failed request for `/_next/image?url=%2Fimages%2Fbg-logo-patern.jpg&w=828&q=75` (`status: 0`).
  - Blog (`/blog`) header/footer logo fails to load (`/_next/image?url=%2Fimages%2Flogo.png&w=256&q=75` and `w=384`, `status: 0`), leaving the logo invisible.

---

## 3. Low-Severity, Visual, & Accessibility Issues

### [LOW-01] Roadmap Visual Contrast & Background Tiling Seam (`http://localhost:8080/#/roadmap`)
- Dark node labels overlap dark cypress trees and dome artwork with low contrast.
- A vertical background tiling seam is visible on the far right of the canvas.

### [LOW-02] Profile Privacy & Non-Functional Avatar Edit Icon (`http://localhost:8080/#/profile`)
- Full phone number (`۰۹۰۲۸۶۲۸۲۵۱`) is displayed unmasked on the profile card, inconsistent with the masked number (`۰۹۰۲***۸۲۵۱`) in the top-left header pill.
- Clicking the blue pencil edit icon on the profile avatar has no effect.

### [LOW-03] Missing Emoji Glyph on Welcome Screen (`http://localhost:8080/`)
- The Hodhod speech bubble renders a missing glyph box (`□`) before `"به اپلیکیشن"`.

### [LOW-04] Chat `Enter` Key Default (`http://localhost:8080/#/chat`)
- Pressing `Enter` in chat inserts a newline instead of sending because `"ارسال پیام با کلید Enter"` is OFF by default in Chat Settings.

### [LOW-05] Flutter Web DOM Accessibility Tree Not Exposed (`http://localhost:8080/`)
- Flutter Web exposes only an offscreen `Enable accessibility` button placeholder; activating it did not expand semantic nodes into the DOM.

### [LOW-06] Untranslated Grade Labels & Grid Gap on Next.js Landing Page (`http://localhost:3000/`)
- Grade cards mix English `"Grade 7"`, `"Grade 8"`, `"Grade 9"` with Persian counts (`1 دوره فعال`, `2 دوره فعال`).
- Hero section initially appears low-opacity/washed out before scrolling.
- Testimonials section renders 2 cards in a 3-column grid, leaving an empty column on the left.

### [LOW-07] Blog Layout/Contrast & Duplicated `<title>` Suffixes (`http://localhost:3000/blog`, `/about`)
- `/blog` uses a separate dark layout without the main site navbar, with low-contrast heading and a light-gray searchbox on a dark background.
- `<title>` on `/blog` and `/about` appends a duplicated site suffix (`... | مؤسسه آموزشی جهت | مؤسسه آموزشی جهت`).

### [LOW-08] Nested `<main>` Landmarks on Course Detail (`http://localhost:3000/courses/...`)
- A `<main>` element is nested inside another `<main>` landmark.

### [LOW-09] `/login` vs `/register` Inconsistencies (`http://localhost:3000`)
- `/register` renders the full site footer below the auth card while `/login` omits it; the "شرایط استفاده و حریم خصوصی" disclaimer is plain text without links.

### [INFO-01] Third-Party Tracker Failures (`http://localhost:3000/`)
- Requests to `https://cdn.adpix.net/t.js?id=AP-C967C21DF8&v=4` and `https://collect.adpix.net/*` fail/abort (`status: 0`) in local environments.
