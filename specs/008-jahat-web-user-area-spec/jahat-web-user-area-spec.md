# Feature Specification: Jahat Web User Area — Complete Living-World Learning Experience

**Feature name:** Jahat Web User Area  
**Working feature slug:** `jahat-web-user-area`  
**Status:** Draft for implementation  
**Target repository:** `ARUSH221617/jahat`  
**Target application:** `apps/web` (existing Jahat Next.js website)  
**Delivery model:** One complete, production-ready release for active destinations. Destinations explicitly marked **Pending** in Section 3 (`Study planner / focus hub`, `/downloads`, `/parent`) are held for later and excluded from the current release gate.

## 1. Product intent

Transform the authenticated user area of the current Jahat website into a complete, responsive, Persian-first web learning application. Reproduce the functional journeys, business rules, and capabilities of the current Jahat Flutter app in a newly designed web interface. Students must be able to discover, purchase, learn, practice, receive support, and track progress directly on the website without installing the mobile application.

Jahat is a conceptual-learning accelerator, not merely a video library. Its experience must implement the learning cycle: discovery → understanding → practice → consolidation → review → mastery. The new user area must support real customers and real purchases, not a prototype with simulated data.

Keep the existing public website, SEO, course sales pages, authentication entry points, admin tools, customer accounts, course content, and production data. The web user area is an expansion of the existing product, not a separate application or a replacement for the future native app.

### 1.1 Authoritative references

Inspect the latest repository state before implementation:

- `docs/gamification-ui-design.md` — the repository's gamification reference (referred to as `design-gamification.md` in the brief). The primary visual inspiration is its **Tactile Living-World Arcade** direction.
- `docs/design.md` — unified design system, RTL/LTR rules, learning player, accessibility and four-state policy.
- `docs/jahat.md` — product mission, pedagogy and brand.
- `docs/hodhod-soul.md` and `docs/hodhod-animations.md` — Hodhod persona, poses, behavior and animations.
- `apps/jahat_app/lib/config/routes/app_routes.dart`, `apps/jahat_app/lib/config/navigation/navigation_items.dart`, and all corresponding pages, providers, models, services and tests — authoritative current app user flows.
- `apps/jahat_app/docs/mobile.md` and `apps/jahat_app/docs/web.md` — functional intent; reconcile historical descriptions with current implementation.
- `specs/roadmap-0001-completion/spec.md` and its contracts — canonical roadmap behavior and progress-preserving authoring.
- `packages/api-contracts`, `docs/openapi.json`, `server/core-api`, and `apps/web` — existing backend contracts, authentication, media, payments and web conventions.
- `ARUSH221617/jahat_app/README.md` — original product requirements for adaptive learning, SRS, focus, parent reporting, and gamification. Translate supported product requirements into the complete web experience without retaining its historical V1/V2/V3 delivery split.

Current code and canonical API contracts govern existing implementation details. Do not restore a retired parallel Skill Tree route: integrate mastery and recommendations into the canonical course roadmap. If a requested capability has no implementation yet, build the necessary real, backward-compatible server capability rather than silently omit it. Resolve document conflicts explicitly in the implementation plan.

## 2. Actors and authorization

- **Guest:** browses the public site, catalog, course detail, samples and pricing; begins purchase or authentication.
- **Student:** accesses entitled content; learns, takes assessments, reviews mistakes, manages study time, communicates, and participates in gamification.
- **Parent/guardian:** accesses only explicitly linked students' permitted reports, goals and real-world rewards.
- **Teacher/mentor/grader:** manages assigned support conversations, feedback and written-response assessment using existing authorized workflows.
- **Admin/content manager:** administers courses, roadmaps, exams, users, permissions, purchases, moderation and configuration through existing admin tools. Extend these only where needed to make new features operational.

Never trust a role, purchase status, exam result, mastery score, reward value or device count supplied by a browser. Enforce authorization on the server for every protected operation.

## 3. Information architecture and navigation

Retain the existing public routes and the existing `/dashboard/learn/[lesson-slug]` lesson player. Place the new protected user-area shell under `/learn`. The following paths reflect the target routing structure; destinations marked **Pending** are deferred for now and excluded from the current release gate.

| Destination | Persian label | Content | Status |
| --- | --- | --- | --- |
| `/learn` | خانه | Personalized home, resume, daily quests, courses and upcoming work | Active |
| `/learn/roadmap`, `/learn/roadmap/:courseId` | نقشه راه | Purchased course worlds, chapters, stepping stones, progression | Active |
| `/learn/gamification`, `/learn/gamification/pet` | جهت‌یار | Hodhod sanctuary, pet care, rewards, quests and shop | Active |
| `/learn/chat`, `/learn/chat/:roomId` | گفتگو | Support, teachers, groups, messages and AI entry | Active |
| `/learn/profile` | پروفایل | Profile, learning stats, access and account management | Active |
| `/dashboard/learn/[lesson-slug]` | درس | Existing interactive video player with all needed features (`apps/web/src/app/(learn)/dashboard/learn/[slug]/LearnDashboardClient.tsx`); link to and reuse this route from `/learn` | Existing |
| `/learn/exams`, `/learn/exam/:examId`, `/learn/exam/boss/:examId`, `/learn/exam/result/:submissionId` | آزمون‌ها | Exams, battles, submissions and results | Active |
| `/learn/remedial`, `/learn/remedial/:submissionId` | رفع اشکال | AI analysis, learning gaps and recommended review | Active |
| `/learn/review` (Review / SRS) | مرور | Leitner flashcards, due reviews and history | Active |
| Study planner / focus hub | مدیریت زمان | Pomodoro, planning, tasks, matrix and time blocks | **Pending** |
| `/learn/gamification/leaderboard` | لیگ‌ها | Leaderboard, leagues, challenges and duels | Active |
| `/learn/notifications` | اعلان‌ها | Read/unread notifications and actionable deep links | Active |
| `/learn/reports` | گزارش‌ها | Progress, mastery, learning and study history | Active |
| `/learn/settings`, `/learn/settings/chat`, `/learn/settings/ai`, `/learn/profile/edit` | تنظیمات | Preferences, privacy, AI/chat controls, device sessions | Active |
| `/downloads` | دانلودها | Available offline resources, storage and synchronization | **Pending** |
| `/parent` | پنل والدین | Linked student summaries, reports and parent-created rewards | **Pending** |

**Mobile:** preserve the app's five destination items in RTL reading order — Roadmap, Jahat-Yar, Home (center), Chat and Profile. Persistent safe-area-aware bottom navigation with clearly indicated selection. Secondary tools are reachable from relevant screens and an accessible menu; do not overwhelm the five-tab bar.

**Desktop:** right-hand RTL sidebar with the same five destinations, collapsible secondary navigation, contextual breadcrumbs, header/HUD, and appropriate content or companion side panels. Tablet uses an adapted sidebar or bottom navigation. Navigation must support browser back/forward, reload, direct links and keyboard focus; full-screen lessons and timed exams can suppress distractions without trapping the user.

The protected shell must not replace or restyle the public marketing site or admin design system unnecessarily.

## 4. Complete end-to-end user flows

All flows are equally required for release.

### US-01 — Discover → authenticate → purchase → enroll
**As a visitor, I want to buy a Jahat course and start learning immediately in the browser.**

1. Visit the current public site, browse the catalog, choose a course by grade/subject, open its detail page and review syllabus, samples, pricing and access conditions.
2. Select the course and proceed to checkout. If authentication is required, retain the intended destination and cart context.
3. Enter the existing phone/OTP or approved authentication flow; receive and verify OTP; register or sign in with the same account used by the app. Complete required consent and profile fields.
4. Return to checkout, display an authoritative server-generated price/discount/order summary in the correct existing currency (with explicit rial/toman units), then initiate the existing payment provider flow.
5. On return from the payment gateway, verify the transaction on the server, confirm the order, create/activate enrollment exactly once and initialize the canonical course roadmap.
6. Show confirmation with course access, receipt/order history and a clear start-learning action. Return users see the new course on Home and Roadmap.
7. Handle pending, failed, canceled and duplicate callbacks; do not grant entitlement on an unverified return URL. Allow retry, provide support and reconcile delayed payment status.

**Acceptance:** A verified payment unlocks exactly one enrollment; repeat verification creates no duplicate charges, rewards or enrollments. An unentitled account cannot access paid media or courses via direct link. Existing app purchases are visible on web.

### US-02 — Onboard → personalized home
**As a new student, I want a learning path suited to my needs.**

1. Complete a concise profile (name, grade, relevant subject/goal preferences), required consent and optional notification preferences.
2. Perform the diagnostic adaptive assessment when required by an enrolled course; support resume, server-scored responses and clear results.
3. Calculate initial mastery using existing assessment logic or an explicitly implemented IRT model; integrate ongoing DKT mastery tracking, validated against education data, into recommendations without creating a competing roadmap state.
4. Explain the recommended next activity and introduce Hodhod and the navigation, without forcing a lengthy tutorial. Allow nonessential onboarding steps to be skipped and revisited.
5. Home shows real enrolled courses, resume lesson, next activity, upcoming exams, due reviews, study plan, quests, achievements and relevant notifications. For no courses, link to catalog.

**Acceptance:** Refreshing or switching devices preserves onboarding and progress; returning users resume rather than restart. No diagnostic outcome is fabricated.

### US-03 — Explore course → roadmap → complete activity
**As a student, I want to know where I am and what to learn next.**

1. Open Roadmap and select an owned course/world.
2. Explore chapters and the living stepping-stones path; show active, available, in-progress, completed, failed and locked status according to the canonical contract.
3. Select a node to view topic, activity type, requirements, estimated duration, earned stars/rewards, and a start/resume action.
4. Complete the referenced video, reading, mini quiz, task, consultation or test. Use the canonical activity-completion contract and server-authoritative requirements.
5. If requirements are satisfied, persist completion, stars, XP, mastery and unlock dependent nodes; otherwise surface the reason and next remediation.
6. Return to the same roadmap location and updated state, with next lesson or boss battle highlighted.

**Acceptance:** Correct prerequisite gating, real enrollment checks, stable node IDs, no fake locked/unlocked states, no duplicated XP on replay, and immediate web/mobile consistency. An admin's roadmap edits must not erase valid student progress.

### US-04 — Learn with interactive, access-controlled video
**As a student, I want to study lessons interactively with a reliable player.**

> **Existing implementation:** The interactive video player with all needed features already exists at `/dashboard/learn/[lesson-slug]` (`apps/web/src/app/(learn)/dashboard/learn/[slug]/LearnDashboardClient.tsx`). Integrate and route lesson links from `/learn` to this existing player rather than building a duplicate route under `/learn`.

1. Open a lesson from Home, roadmap, an AI link or a timestamped comment; enforce entitlement and active session.
2. Present a 16:9 player, smart chapters, play/pause, speed, seeking, quality, fullscreen/theater, subtitles/transcript where available, and accessible controls. Restore saved playback position.
3. Render lesson notes, materials, chapter list, in-video quizzes and timestamp-linked comments/questions. Save personal notes/bookmarks and progress.
4. At a configured in-video checkpoint, pause if required, present the question, submit, provide feedback and resume according to policy.
5. Ask Hodhod/AI Copilot about the current segment; show grounded explanation and referenced lesson timestamp. Clicking a valid citation seeks to the referenced segment or opens the entitled lesson.
6. On completion, persist progress, check actual required activities, update roadmap and rewards, then offer next lesson; show cancelable 10-second next-item countdown where applicable.
7. Handle connectivity interruption, key expiry, revoked access, buffering and retries without losing completed progress.

**Acceptance:** Use real private HLS authorization and server-validated media keys; where existing media policy requires it, render account-bound dynamic watermark into WebGL/Canvas with supported Canvas fallback, authorized signed access and tamper detection. Never claim screen capture prevention or equivalent commercial DRM. Native and supported HLS browser paths must work for authorized users; preserve privacy of displayed watermark data.

### US-05 — Assess → battle → result → improve
**As a student, I want useful feedback from normal exams and gamified challenges.**

1. Browse available assessments or enter an unlocked exam node. Show rules, question count, duration, attempt policy and eligibility.
2. Start timed/untimed exam or boss battle. Render Persian text, images and correctly isolated LTR math. Support navigation, answer changes, saving and recovery according to exam policy.
3. During boss battle, validated correct responses reduce boss HP and update combo; wrong answers provide allowed feedback and retry/remediation. Avoid revealing solutions during a restricted assessment.
4. For written questions, upload permitted images/files of handwritten work, validate type/size and associate each response with the submission. AI may create a rubric-based draft grade; authorized graders finalize where required.
5. Submit explicitly or at server-authoritative timeout; prevent duplicate finalization. Show pending grading if appropriate, then result, score, strengths, mistakes, mastery and answers according to permissions.
6. Award verified XP/stars/chest outcomes, update progression, generate remediation and eligible SRS cards, and present next steps.

**Acceptance:** Grading, battle state, timers, attempt limits, rewards and final results cannot be forged by browser state. Interrupted exams recover or finalize under policy. Retakes preserve history and reward idempotency. AI draft marks are distinguished from final grades.

### US-06 — Diagnose weaknesses → spaced repetition → mastery
**As a student, I want help learning from mistakes.**

1. Open results, remedial dashboard or review hub and see weaknesses grouped by actual skill, misconception and evidence.
2. View AI-generated actionable recommendations linked to specific authorized lessons, chapters, timestamps and exercises; clearly distinguish suggestions from verified grades.
3. Create SRS cards from eligible mistakes only once, using the existing Leitner/scheduling rules. Allow manual flashcards where supported, show due queue and review history.
4. Reveal answer, record recall accuracy and eligible recall-speed reward, schedule next review and update mastery. Never require speed at the expense of accessibility.
5. Revisit a recommended lesson/quiz or attempt a reassessment and reflect real improvement on the roadmap and reports.

**Acceptance:** No fictional mastery or citations. Duplicate submission sync does not duplicate cards, due reviews or rewards. AI errors have a retry/manual path.

### US-07 — Hodhod AI, live chat and support
**As a student, I want a persistent study companion and real human support.**

1. Open Hodhod's dedicated chat or accessible companion action from the current screen. Keep context of the course/lesson where authorized.
2. Ask via text or microphone when permission/support permits; show transcribed text or streaming reply, stop/retry controls and clear microphone status. Never record silently.
3. Retrieve grounded AI explanation and permitted course citations using the existing AI service and vector index; open exact authorized lesson timestamps.
4. Open Chat for assigned mentors, course groups, channels or support; view room list/unread count, history, message composer, replies and supported attachments (images, documents or voice).
5. Deliver through existing authorized real-time transport with pending, sent, failed and retry behavior; synchronize read state and notify users.
6. Provide moderation, reporting, blocking where appropriate, and real support ticket escalation. Expose chat/AI preferences, and handle permission denial with text alternatives.

**Acceptance:** Distinct AI and human sender identity, room membership checks, private attachment authorization, reliable reconnect and deduplication, no data leakage across accounts, and context-appropriate child-safe behavior. The companion does not obstruct exams, reading or navigation.

### US-08 — Gamification, pet sanctuary and rewards
**As a student, I want my real study progress to unlock motivating rewards.**

1. Home/game HUD displays server-derived XP/level, streak, Gems and any configured shields/hearts. Open details with quick sheets/popovers.
2. Enter Jahat-Yar sanctuary; interact with the persistent named Hodhod/pet representation, view happiness, energy, bond and growth, rename, feed/play and perform supported care actions.
3. Complete real quests, lessons, assessments, recall activities or focus sessions; claim earned daily/weekly quest rewards and chests.
4. See achievements, level bars, earned stars, streak history and eligible freeze/repair actions; purchase/equip cosmetics and boosters using earned Gems.
5. View league standings, promotion/demotion rules, and appropriately moderated timed/real-time duels or challenges; use fair matchmaking, disconnect handling and server-scored results.
6. Support approved in-platform bounty/market flows, Gem sinks/burn, transparent configurable pricing and transaction history. No real-money cash-out or conversion of virtual currency.
7. Maintain XP as non-spendable progression and Gems as spendable virtual currency. Enforce the existing daily 50-Gem earning cap, escalating streak repair policy, validated transactions and configured league rules.

**Acceptance:** Transactional ledger or equivalent authoritative reward service, atomic balances, idempotent claims, no negative balance or double spend. Celebrations reflect actual achievements only. Rewards, pet state and account balances remain consistent across platforms. No purchase-pressure dark patterns, shaming, or paid randomized rewards for minors.

### US-09 — Manage study time and focus *(Pending)*
> **Status:** Pending for now (deferred with the `Study planner / focus hub` destination).

**As a student, I want to plan and complete a productive study session.**

1. Open the time management hub from Home or profile tools; define or edit study goals, tasks, Eisenhower matrix and time blocks using Persian calendar presentation where applicable.
2. Connect study tasks to lessons and course roadmap; show calendar/agenda, reminders and conflict states. Support authorized Google Calendar/iCal integration and explicit user consent.
3. Start/pause/resume/end a configured Pomodoro with subject/lesson association; support study and break modes and clear timers.
4. Enable in-web focus mode with distraction-free UI, quiet companion, optional notifications and reduced in-app interruptions. Warn on leaving the session when supported; do not imply OS-level blocking.
5. On completion, validate elapsed time, save study record and update supported focus combo/pet growth/rewards (including the configured 1.25x XP rule when eligible).
6. Show daily/weekly study statistics, missed tasks and an editable next plan.

**Acceptance:** A backgrounded or refreshed tab reconciles with server time and session state; replaying a session does not duplicate rewards. Browser notifications and calendar permissions are optional; denied permissions do not block study.

### US-10 — Reports, parent linking and support
> **Status note:** Student reports (`/learn/reports`) are active; the `/parent` panel and parent-linking UI are **Pending** for now.

**As a student or authorized parent, I want trustworthy learning reports.**

1. Student opens reports for real course completion, scores, mastery/weaknesses, review, streaks and study time; filter by course/date and view underlying activities.
2. Parent authenticates through the approved linking/invitation process with necessary authorization/consent; unauthorized links are rejected and can be revoked.
3. Parent sees only permitted linked-student data, daily/weekly trends, alerts, achievements and learning goals. Do not expose private messages or AI conversations by default.
4. Parent defines eligible real-world reward or bounty conditions; student sees them, progress is calculated from verified activity, parent acknowledges fulfillment.
5. Support and mentors can act only on assigned/authorized students, with feedback and audit trails.

**Acceptance:** Report aggregates match source records; one student's data is never visible to an unlinked parent. Linking, revocation and permissions are tested.

### US-11 — Profile, devices, offline and return visits
**As a returning user, I want my account and learning state to follow me safely.**

1. View/edit permitted profile fields, avatar, accessibility preferences, theme, notifications, AI/chat preferences and order/enrollment history.
2. View registered devices and active sessions. Register up to three devices and allow at most two simultaneous sessions per account; deny the third simultaneous session. Provide safe revocation and reauthentication. Do not count ordinary tabs as separate physical devices or rely on invasive fingerprinting.
3. Install the PWA on browser/OS combinations that support it; use the regular site otherwise. Handle valid notification permission requests and deep links.
4. *(Pending — `/downloads`)* View explicitly available offline resources and cached own-account progress/roadmaps, with status and storage/eviction controls. Queue only permitted offline actions for idempotent reconciliation. Show stale state and sync status, never imply online verification occurred offline.
5. Logout/revoke clears authenticated cached private content and pending sensitive requests; session expiry returns to sign-in and preserves only safe destination context.

**Acceptance:** Native and web share an account, entitlements and canonical progress. Offline user-data caches must be partitioned and wiped at sign-out. Respect browser storage limits and session constraints.

## 5. Web design requirements — Living-World Arcade

Create an original, cohesive Jahat web design, inspired by the visual/interaction language of `design-gamification.md` (actual repository file `docs/gamification-ui-design.md`), not a literal rendering of Flutter screens or a copy of any proprietary interface.

### 5.1 Visual direction
- The experience should feel like a living world a student travels through, not a generic flat LMS dashboard.
- Three screen moods: **study** for lessons, notes, reports, settings and chat; **world** for home, roadmaps, sanctuary, quests and leagues; **arena** for boss battles, duels and challenges. Use **celebration** only as earned-event overlay.
- Study: calm paper/cool canvas, faint dot pattern, high legibility, minimal animation. World: atmospheric blue/cool sky or dark ocean gradients, subtle topography, biome glow and dimensional stepping stones. Arena: restrained violet/crimson energy, vignette and grid with clean question surfaces.
- Academic clarity overrides decoration. Geometry, animations and rewards may feel playful, but exam questions, formulas, instructional prose and media remain readable and stable.
- Use the repository's owned art, Hodhod assets and approved animations; create missing original Jahat assets when necessary. Do not import third-party character/UI assets without rights.

### 5.2 Shared visual tokens
Map existing web OKLCH/Tailwind tokens to the gamification palette. These values express reference intent, not a replacement for contrast validation.

| Role | Light | Dark / reference |
| --- | --- | --- |
| Primary action | #2D38C8 / #4788F2 | #4B64D9 |
| Earned reward / XP | #FFCB00 | #FFD95A |
| Mastery / success | #10B981 | #22C58B |
| Streak / combo | #F97316 | #FB923C |
| Gems / energy | #06B6D4 | #22D3EE |
| Boss / epic | #8B5CF6 | #A78BFA |
| Danger | #C53637 | #EF4444 |
| Locked / neutral | #E2E8F0 | #1E293B |

**Strict gold rule:** gold means actual earned XP, stars, reward or earned rarity; never use it to decorate ordinary navigation or meaningless interactions.

- Tactile 3D cards and primary controls: 2px border, 3–4px lower lip, ~16px radius, optional sheen. Preserve 3.5px press travel and short feedback transitions without layout shift. Quiet actions may use simple flat styles.
- HUD: actionable compact pills for streak, Gems, XP/level and supported health/shields; glossy, accessible progress bars, earned milestone markers, and segmented boss HP when applicable.
- Roadmap: emerald completed nodes with earned stars; cobalt active node with Hodhod/start action; matte slate locked nodes and explanation; arcane-violet hex/crown boss nodes. Biome/chapter scenery must be lightweight and not interfere with interaction.
- Quest cards, loot rarity, shop cards, sheets, sanctuary growth and result celebrations share tokens rather than screen-specific visual systems.
- Reuse existing approved IRANSansWeb FaNum body and IRANYekan display typography. Use `lang="fa"` and `dir="rtl"`; use CSS logical spacing. Video seekbars, timers, English code and mathematical notation stay LTR and visually correct.
- Light/dark theme, explicit theme preference, accessible high contrast and reduced motion; honor system settings. Minimum 48×48 CSS px interactive targets with sufficient spacing and visible focus.

### 5.3 Hodhod behavior
Hodhod (هدهد), Jahat's owned companion, is the living interactive core. Adapt approved animation assets and canonical poses for web: neutral, crest, wave, point, reading, curious, thumbsup, jump and talk. Use large living stage on Home/Sanctuary, compact companion in arena, and quiet unobtrusive mode during lessons/exams. Tapping triggers a silent guard pose, not a speech popup; follow `docs/hodhod-soul.md` on this behavior. Friendly naturally spoken Persian, age-appropriate study buddy; never shame students, fake praise or show server jargon. Provide dismiss/mute and reduced-motion alternatives.

### 5.4 Page layouts
- Home: welcome/continuation action, Hodhod stage, HUD, current learning and study plan, quest and review summaries.
- Roadmap: large scrolling map showing chapter progression, contextual node sheet, persistent course switcher; provide keyboard-accessible list equivalent.
- Lesson: desktop video/content with right RTL syllabus rail (~320–380px); mobile video at top, chapter sheet and sticky completion/next controls. Focus/cinema mode and LTR time control.
- Exam/arena: uncluttered assessment surface, timer/progress, question navigation, companion and battle indicators outside reading surface.
- Chat: desktop conversation list + room, mobile full-screen room and composer; stable keyboard-safe input.
- Sanctuary: mascot stage, pet stats, care actions, growth, cosmetics, quests and achievements.
- Reports/parent: readable accessible charts plus textual/tabular equivalents and visible units.
- Profile, checkout and settings: clear functional forms; never gamify spending decisions or account/security controls.

Every destination must have real **loading, success, empty, error, unauthorized (where applicable), offline and pending-sync states**. Skeletons match final geometry. Empty shows useful next step; errors show natural Persian, retry and support reference. No fake accounts, fake activity, simulated purchases, or placeholders on production screens.

## 6. Integration and architecture requirements

1. Extend `apps/web` using its existing Next.js App Router, React, TypeScript, Tailwind and component conventions. Use route-group separation and scoped layouts/tokens. Do not create a new repository, Flutter web embed or duplicate backend.
2. Keep `server/core-api` (Fastify), PostgreSQL/Prisma, Redis, existing AI and media services as shared authorities. Integrate through approved API contracts and thin server-side BFF where appropriate. Reuse existing authenticated flows and token exchange; do not introduce competing authentication.
3. Inventory current web/app route, feature, entity and API coverage. Match every user-facing screen and action in the current Flutter app to a web destination, a verified shared workflow, or an explicitly documented browser limitation with a functioning equivalent. Include missing server endpoints, schema migrations, shared types, generated OpenAPI contracts and access checks in the same release.
4. Keep existing admin authoring, purchases, account identities, roadmap IDs, content metadata and progress. Use additive/backward-compatible migrations, maintain mobile API clients, and avoid destructive schema changes. Do not put secrets in client bundles.
5. All monetary and reward operations, assessment completion, enrollment, device/session limits and roadmap gates must be server-authoritative, transactional where appropriate, idempotent and auditable. Never use local storage as authority for balances, access or grades.
6. Use existing payment provider integration and securely verify callbacks server-side; retain redirect/resume, receipt, reconciliation and support flows. Respect data privacy and minimize telemetry (never send private student chat, OTPs, credentials or media keys to analytics).
7. Use authorized HLS/asset access, private storage and established transcoding policy; test native HLS and browser playback. Keep keys out of persistent browser caches, apply short-lived credentials and revoke access on session revocation.
8. Implement PWA manifest/icons/service worker under the correct scope. Cache static assets, permitted content and minimal own-account records only; never cache OTP, checkout, private key responses, sensitive auth endpoints or unrestricted paid content. Prevent stale service-worker deployments from breaking public/admin pages.
9. Retain the future native app as a client of the same services. New shared APIs/data must be compatible with native client contracts so that returning to app development does not require rebuilding the product backend.

### 6.1 Platform constraints and complete web equivalents
The browser does not grant arbitrary operating-system app/site blocking, native background wake-word listeners or guaranteed tamper-proof offline video. Deliver the corresponding accessible web experience within this release: distraction-free in-site Focus Mode, explicitly consented push-to-talk, browser-supported reminders, permitted offline learning resources and sync. Secure paid offline playback may be offered only if a verified browser-compatible licensing/protection mechanism meets Jahat's access requirements; otherwise show honest online-only availability and keep native-only capability out of claims about the web. Do not bypass browser permissions or label client-side canvas watermarking as unbreakable DRM. Record these platform differences in release documentation; this is not a deferred web feature phase.

## 7. Non-functional requirements

- **Responsive:** supported mobile widths from 320 CSS px through desktop, tablets, portrait/landscape, safe areas and zoom; no horizontal overflow except intentional isolated data/code regions.
- **Accessibility:** WCAG 2.2 AA, text contrast at least 4.5:1 and relevant non-text contrast 3:1; keyboard-only use, focus management, accessible dialogs, readable Persian labels and live updates, reduced-motion support. No critical flows depend on color, pet gestures or animations.
- **Reliability:** respect server time, retries, idempotency, atomic writes, multi-tab coordination, reconnect and stale-cache behavior; show pending state honestly.
- **Security/privacy:** role and object authorization, CSRF/XSS protection, rate limits, file validation, session/device revocation, private assets, audit logs, retention/deletion and age-appropriate privacy/safety controls. No unauthorized disclosure of student information.
- **Performance targets:** at p75, LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 for representative mobile routes under defined test conditions. Lazy-load animation/game/player bundles; never block login or checkout on them. Treat the PRD's <4s AI P95 and <500ms media-segment/seek targets as benchmark objectives measured with representative infrastructure and connection conditions; record actual results and errors.
- **Observability:** instrument frontend errors, API latency/failure, auth, payment verification, player failures, course completion, assessment, reward reconciliation and sync without sensitive payloads. Use correlation IDs and existing monitoring; target 99.5% monthly availability with documented measurement.
- **Commercial usability:** track consent-compatible conversion funnel (course view → checkout → verified payment → first lesson), activation, progress and return sessions. Establish baseline production metrics rather than invent results.

## 8. Acceptance and release gate

A single release is acceptable only when all user journeys US-01–US-11 and requirements above are implemented and testable. Parallel engineering work or internal dependency ordering is acceptable; no scope tiers or partial commercial release are defined by this specification.

- [ ] Public website, login, checkout and admin regression tests pass.
- [ ] Guest-to-verified-payment-to-first-lesson journey succeeds using a real configured test payment integration; canceled/failed/duplicate callbacks never unlock content.
- [ ] Every current Flutter student route and action has an implemented web equivalent or explicitly verified browser-bound replacement, documented in a parity matrix.
- [ ] Enrolled student completes a genuine roadmap activity and the next valid node becomes available; a disallowed action is rejected server-side.
- [ ] Interactive streaming, notes, in-video questions, progress restoration, timestamp citations, private access, loss of connectivity and device limits are tested.
- [ ] Normal exam, boss battle, timed expiry, written-answer/AI-draft moderation, results, adaptive remediation and SRS workflows pass.
- [ ] AI chat, voice consent/fallback, human support messaging, attachments, moderation, notifications and reconnect pass authorization and error tests.
- [ ] Reward cap, claims, pet actions, streak repairs, cosmetic purchases, leaderboards, challenges/duels, bounties and economy transaction consistency pass.
- [ ] Reports (`/learn/reports`), account settings, device/session controls and PWA behavior pass (`Study planner / focus hub`, `/downloads`, and `/parent` are **Pending** for now).
- [ ] Verify same-account progress, enrollment, rewards and reports against native API contracts; validate shared migrations and existing app regression compatibility.
- [ ] All UI screens match the Jahat living-world design direction and are visually checked in RTL light/dark, mobile/tablet/desktop and reduced-motion modes. No clip/overflow, missing states, decorative filler or unusable controls.
- [ ] Accessibility checks (automated and keyboard/screen-reader spot checks), real-device/browser tests (Chromium, Firefox, Safari/iOS where relevant), load/security tests and representative performance measurements pass documented criteria.
- [ ] Run production builds, lint/type checks, unit, integration and end-to-end tests with CI; deploy to a production-like isolated environment and verify health, payment, media, upgrade/rollback and database backup compatibility before release.
- [ ] All required functionality uses production-ready services/configuration. No TODO-only screens, placeholder APIs, mocked production data, hidden broken features or misleading success messages.

## 9. Implementation handoff

Use GitHub Spec Kit's specification, planning, tasks, and implementation workflow (or the existing repository equivalent). Derive a single integrated plan, contract/data-model changes, traceable requirements and test tasks from this specification. Reference the canonical repository design documents directly. Resolve route conflicts and implementation-specific gaps through inspection before changing code. Do not modify production or push changes from this specification alone; implementation and release must follow the repository's normal review and deployment controls.

**Definition of done:** A real student can purchase a real course, enter the existing Jahat website, use the same complete educational and gamification experience as the app through a web-native design, return across devices, and retain access, progress, account state and support without downloading an application.
