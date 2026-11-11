---
description: "Dependency-ordered implementation tasks for Jahat Web Platform Hardening & Comprehensive Quality Overhaul"
---

# Tasks: Jahat Web Platform Hardening & Comprehensive Quality Overhaul

**Input**: Design documents from `/specs/002-web-audit-improvements/` (`plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api-endpoints.md`, `quickstart.md`)  
**Feature Branch**: `002-web-audit-improvements`  
**Constitution**: Enforced (Modular boundaries, Zero-Mock 4-state coverage, Persian RTL, user-scoped media, S3 web streaming, YAGNI)

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Parallelizable (different files, no blocking dependency)
- **[Story]**: Associated user story (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`, `[US6]`, `[US7]`)
- Explicit target file paths specified for each task

## Path Conventions (Jahat Monorepo)

- **Web Frontend**: `apps/web/src/app/`, `apps/web/src/components/`, `apps/web/src/lib/`, `apps/web/src/context/`
- **Core API Backend**: `server/core-api/prisma/`, `server/core-api/src/`
- **Contracts & Types**: `packages/api-contracts/`, `packages/shared-types/`
- **Tests**: `apps/web/tests/api/`, `apps/web/tests/components/`, `apps/web/tests/seo/`, `apps/web/tests/e2e/`

---

## Phase 1: Setup & Shared Contracts

**Purpose**: Establish data transfer contracts, DTOs, and typed client SDKs across the monorepo

- [X] T001 [P] Declare shared TypeScript DTOs, interfaces, and enums for `LessonNote`, `InteractiveCheckpoint`, `Certificate`, `Order`, `Coupon`, and `OrderStatus` (`PENDING`, `SUCCESS`, `FAILED`, `EXPIRED`) in `packages/shared-types/src/index.ts`
- [X] T002 Update OpenAPI 3.0 schema definitions for web hardening endpoints (`GET /api/orders/:id`, `POST /api/orders`, `GET /api/v1/media/key`, `GET /api/user/notes`, `PUT /api/user/profile`, `GET /api/cron/reconcile-payments`) in `packages/api-contracts/openapi.json`
- [X] T003 Rebuild API contracts client and regenerate shared types: `pnpm --filter @jahat/api-contracts build:contracts`

---

## Phase 2: Foundational (Core Infrastructure, Schema & Singletons)

**Purpose**: Database models, migrations, singletons, socket error listeners, and connection pooling that MUST be complete before ANY user story begins

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T004 Add Prisma models for `LessonNote` (quoting constraints verbatim: `content` "Non-empty string, maximum 10,000 characters", `timestampSec` "Non-negative float within the bounds of `lesson.duration * 60`", `userId` "Strictly matches authenticated user session"), `InteractiveCheckpoint` (quoting constraints verbatim: `isRequired` default `true`, `question` text, `options` Json, `correctIndex` Int, `explanation` text), `Certificate` (quoting constraints verbatim: `certificateNo` unique "Format: 'JHT-2026-XXXXX'", `verificationHash` unique "SHA-256 hash for QR code lookup"), update `Order` status enum (`PENDING`, `SUCCESS`, `FAILED`, `EXPIRED`), and currency default `'IRT'` in `server/core-api/prisma/schema.prisma`
- [X] T005 Run Prisma database migration and generate Prisma Client: `pnpm db:migrate`
- [X] T006 [P] Maintain cached `S3Client` singleton with reusable connection pooling and 5-minute configuration TTL in `apps/web/src/lib/s3-storage.ts`
- [X] T007 [P] Cache dynamic role permission maps in memory with 60-second TTL and invalidation hook in `apps/web/src/lib/permissions.ts`
- [X] T008 [P] Optimize database connection handling, disable verbose `log: ["query"]` in production, and assign `globalForPrisma.prisma` consistently across environments in `apps/web/src/lib/db.ts`
- [X] T009 [P] Configure Redis client singleton with mandatory `.on("error", ...)` socket handlers and connection pooling in `apps/web/src/lib/redis.ts`

**Checkpoint**: Core infrastructure, database schema, singletons, and shared client contracts ready

---

## Phase 3: User Story 1 - Bulletproof Checkout, Accurate Discounts & Bundle Fulfillment (Priority: P1) 🎯 MVP

**Goal**: Deliver rock-solid order placement, discount calculation from `course.features`, digital quantity locking (max 1), duplicate purchase prevention, atomic coupon redemption upon verified payment, IDOR protection on order lookups, and automated payment reconciliation.

**Independent Test**: Log in as a student, add a course with a promotional discount to the cart, apply a single-use coupon, and verify:
1. `GET /api/orders/[id]` rejects unauthenticated requests with HTTP 401 and foreign user requests with HTTP 403.
2. Checkout billing strictly reflects `discountPrice`/`discountPercent` rather than full base catalog price.
3. Digital product quantities in the cart remain locked to 1.
4. Calling `POST /api/orders` for an already-owned course returns HTTP 400.
5. ZarinPal callback verifies `{ id: orderId, authority }`, transitions order to `SUCCESS`, and atomically increments coupon `uses`.
6. All courses in a purchased bundle appear immediately in the student dashboard and authorize video playback.

### Tests for User Story 1

- [X] T010 [P] [US1] Unit and integration tests for checkout pricing, coupon atomic increment, IDOR authorization, and bundle enrollment in `apps/web/tests/api/orders.test.ts`

### Implementation for User Story 1

- [X] T011 [US1] Enforce session authentication and ownership/admin authorization (`hasPerm("orders.read")`) to close IDOR leaks on `GET /api/orders/[id]` in `apps/web/src/app/api/orders/[id]/route.ts`
- [X] T012 [P] [US1] Calculate order pricing honoring promotional discounts (`course.features.discountPrice` / `discountPercent`) and clamp digital product quantities to 1 in `apps/web/src/app/api/orders/route.ts`
- [X] T013 [P] [US1] Query existing `SUCCESS` orders to prevent duplicate purchases of already-owned courses or bundles (quoting constraint verbatim: "An order cannot contain a course or bundle that the user already owns under an existing `SUCCESS` order") in `apps/web/src/app/api/orders/route.ts`
- [X] T014 [P] [US1] Validate coupon eligibility without incrementing usage counter during order creation (quoting rule verbatim: "checks coupon eligibility (`isActive === true`, `now < expiresAt`, `uses < maxUses`). The usage counter is NOT incremented") in `apps/web/src/app/api/orders/route.ts`
- [X] T015 [US1] Query payment callback records strictly matching `{ id: orderId, authority }`, normalize currency amounts (IRR vs IRT), and atomically increment coupon usage via conditional SQL update (`OR: [{ maxUses: null }, { uses: { lt: maxUses } }]`) in `apps/web/src/app/api/payment/callback/route.ts`
- [X] T016 [P] [US1] Disable and hide quantity increment/decrement controls for digital products (`COURSE`, `BOOK`, `PODCAST`, `BUNDLE`) (quoting constraint verbatim: "For digital products (`COURSE`, `BOOK`, `PODCAST`, `BUNDLE`), `OrderItem.quantity` is strictly capped at `1`") in `apps/web/src/app/(default)/cart/page.tsx`
- [X] T017 [P] [US1] Lock digital product cart quantity updates to 1 in client cart store `apps/web/src/lib/cart-store.ts`
- [X] T018 [P] [US1] Expand course ownership verification on `/watch/[videoId]` and dashboard syllabus to include courses acquired via `BUNDLE` orders in `apps/web/src/lib/enrollment.ts`
- [X] T019 [P] [US1] Display active enrollment badge with "مشاهده دوره" link and disable purchase button for already-owned courses in `apps/web/src/app/(default)/courses/[id]/CourseDetailClient.tsx`
- [X] T020 [US1] Implement automated payment reconciliation cron job checking unverified ZarinPal requests and transitioning abandoned `PENDING` orders older than 2 hours to `EXPIRED` in `apps/web/src/app/api/cron/reconcile-payments/route.ts`

**Checkpoint**: User Story 1 (Checkout, Discounts, Bundles & Payment Reconciliation) fully operational and testable as MVP

---

## Phase 4: User Story 2 - Protected High-Definition Video Streaming & Interactive Study Stage (Priority: P1)

**Goal**: Deliver secure AES-128 HLS lesson streaming with verified enrollment key delivery, authentic curriculum chapter markers, database-backed timestamped notes, in-video checkpoint quizzes, and throttled progress sync.

**Independent Test**: Log in as an enrolled student and stream a lesson on `/watch/[videoId]`. Confirm:
1. `GET /api/v1/media/key` rejects unauthenticated users with 401 and non-enrolled students with 403 (with non-production bypasses removed).
2. Video timeline renders only authentic curriculum chapters with zero dummy tech/political news markers.
3. Taking a timestamped note persists to the database and syncs across browser refreshes.
4. Lesson auto-advance countdown formats upcoming duration in minutes (e.g., "15 دقیقه" instead of "0 دقیقه").
5. Playback pauses at checkpoint timestamps for interactive math questions and resumes on submission.
6. Progress pings throttle to 15–30s intervals and dispatch via `navigator.sendBeacon` on page unload.
7. Hotkeys (Space/K, J/L, M, F) and Picture-in-Picture operate smoothly without firing while typing in text inputs.

### Tests for User Story 2

- [X] T021 [P] [US2] Unit and integration tests for AES-128 key authorization, lesson notes CRUD, and progress throttling in `apps/web/tests/api/media-learning.test.ts`

### Implementation for User Story 2

- [X] T022 [US2] Enforce course enrollment verification (including nested bundle items) or `lesson.isFreePreview === true` on AES-128 decryption key delivery, removing non-production bypasses in `apps/web/src/app/api/v1/media/key/route.ts`
- [X] T023 [P] [US2] Enforce course ownership verification before generating encrypted HLS playlists in `apps/web/src/app/api/v1/media/playlist/route.ts`
- [X] T024 [P] [US2] Wire encrypted HLS playlist (`mediaAsset.hlsMasterUrl`) into student watch page, removing unencrypted raw video fallback in `apps/web/src/app/(default)/watch/[videoId]/page.tsx`
- [X] T025 [P] [US2] Remove hardcoded dummy tech/political news chapters and display only authentic lesson chapters in `apps/web/src/components/learn/VideoStage.tsx`
- [X] T026 [P] [US2] Implement REST API endpoints for student lesson notes (`GET /api/user/notes` and `POST /api/user/notes` with user ownership validation) in `apps/web/src/app/api/user/notes/route.ts`
- [X] T027 [US2] Refactor `WorkstationTabs.tsx` to persist and load timestamped notes from `POST /api/user/notes` with optimistic UI and local storage fallback in `apps/web/src/components/learn/WorkstationTabs.tsx`
- [X] T028 [P] [US2] Parse WebVTT and SRT timing cues during video transcript ingestion to preserve accurate segment timestamps in `apps/web/src/lib/services/transcript-parser.ts`
- [X] T029 [P] [US2] Throttle lesson progress ping synchronization to 15–30 second intervals and dispatch exit timestamp using `navigator.sendBeacon` in `apps/web/src/components/learn/VideoStage.tsx`
- [X] T030 [P] [US2] Implement interactive checkpoint quiz overlay that pauses playback, renders KaTeX questions, and resumes post-submission in `apps/web/src/components/learn/InteractiveCheckpointOverlay.tsx`
- [X] T031 [P] [US2] Fix auto-advance countdown overlay duration display to format lesson length accurately in minutes in `apps/web/src/components/learn/AutoAdvanceOverlay.tsx`
- [X] T032 [P] [US2] Add Picture-in-Picture (PiP) toggle and keyboard shortcuts (Space/K for play/pause, J/L for seek, M for mute, F for fullscreen) guarded against active input focus in `apps/web/src/components/ui/video-player.tsx`

**Checkpoint**: User Stories 1 and 2 operate independently with verified streaming and interactive workstation

---

## Phase 5: User Story 3 - Secure, Frictionless Authentication & User Profile Management (Priority: P2)

**Goal**: Provide unified mobile phone OTP authentication with WebOTP autofill, safe relative redirect validation, Redis rate limiting on sensitive auth endpoints, two-step OTP verification for phone number changes, and smooth profile updates without page reloads.

**Independent Test**: Navigate to `/login?redirectUrl=https://evil.com`, enter an Iranian mobile phone number, and verify:
1. Interface detects existing vs. new user without requiring manual page hopping.
2. WebOTP API (`autocomplete="one-time-code"`) allows one-tap autofill on supported devices.
3. Redirect destination is sanitized to internal path (`/dashboard`) and rejects external URLs.
4. Sending >3 OTP requests within 5 minutes triggers HTTP 429 Too Many Requests.
5. Changing mobile phone number in profile settings requires OTP verification of the new number.
6. Profile update triggers `router.refresh()` and NextAuth session update without `window.location.reload()`.

### Tests for User Story 3

- [X] T033 [P] [US3] Unit tests for redirect URL sanitization, OTP rate limiting, and profile update verification in `apps/web/tests/api/auth.test.ts`

### Implementation for User Story 3

- [X] T034 [US3] Implement Redis rate limiter middleware (max 3 requests per 5 minutes per IP/mobile) for `POST /api/auth/send-otp` in `apps/web/src/app/api/auth/send-otp/route.ts`
- [X] T035 [P] [US3] Add rate limiting protection on contact form submissions in `apps/web/src/app/api/contact/route.ts`
- [X] T036 [P] [US3] Sanitize `redirectUrl` query parameter to allow strictly relative internal paths (`/` but not `//` or external protocols) in `apps/web/src/lib/auth/redirect.ts`
- [X] T037 [US3] Build unified phone number login/register client component with `autocomplete="one-time-code"` and WebOTP API support in `apps/web/src/app/(auth)/login/LoginClient.tsx`
- [X] T038 [P] [US3] Route `/register` to the unified authentication client flow in `apps/web/src/app/(auth)/register/page.tsx`
- [X] T039 [P] [US3] Require two-step OTP verification before updating `user.mobile` in `apps/web/src/app/api/user/profile/route.ts`
- [X] T040 [US3] Replace intrusive `window.location.reload()` with `router.refresh()` and NextAuth session update in `apps/web/src/app/(dashboard)/dashboard/settings/SettingsClient.tsx`

**Checkpoint**: Authentication, session transitions, and profile security hardened

---

## Phase 6: User Story 4 - High-Throughput Media Streaming, S3 Storage Efficiency & Server Resilience (Priority: P2)

**Goal**: Stream S3 media with HTTP 206 Partial Content byte ranges directly via web streams without memory buffering, restrict upload MIME types to safe images, enforce cron authorization, protect media administrative endpoints, and optimize course rating aggregations.

**Independent Test**: Issue `Range: bytes=0-1048575` request to `/api/media/[...key]`, verify HTTP 206 with `Content-Range` and verify Node.js heap memory remains steady (<250MB). Attempt upload of disallowed file types to `/api/upload` (returns 400). Attempt non-admin calls to `/api/v1/media/upload-url` and `/api/v1/media/encode` (returns 403). Call `/api/cron/*` without valid Bearer token (returns 401).

### Tests for User Story 4

- [X] T041 [P] [US4] Integration tests for HTTP 206 byte-range media streaming, upload MIME whitelisting, and cron authorization in `apps/web/tests/api/media-streaming.test.ts`

### Implementation for User Story 4

- [X] T042 [US4] Implement HTTP 206 Partial Content byte-range streaming from S3 via `transformToWebStream()` in `apps/web/src/app/api/media/[...key]/route.ts`
- [X] T043 [P] [US4] Restrict upload file types to approved whitelist (`image/jpeg`, `image/png`, `image/webp`), enforce size boundaries, and serve with `X-Content-Type-Options: nosniff` in `apps/web/src/app/api/upload/route.ts`
- [X] T044 [P] [US4] Enforce unconditional `Bearer ${CRON_SECRET}` authentication header check failing closed in `apps/web/src/app/api/cron/cleanup/route.ts`
- [X] T045 [P] [US4] Protect `/api/v1/media/upload-url` and `/api/v1/media/encode` with staff permission checks (`media.access` / `courses.access`) in `apps/web/src/app/api/v1/media/upload-url/route.ts` and `apps/web/src/app/api/v1/media/encode/route.ts`
- [X] T046 [P] [US4] Compute course rating average and approved comment counts using PostgreSQL `db.comment.aggregate` in `apps/web/src/app/api/courses/[id]/route.ts`

**Checkpoint**: Media streaming memory leak mitigated; upload, cron, and rating endpoints hardened

---

## Phase 7: User Story 5 - Authentic Student Dashboard, Public Catalog SSR & Design System Polish (Priority: P3)

**Goal**: Replace placeholder ratings and mock live classes with authentic database records and real student progress, fix mobile navigation badge overlap, enable PDF certificate downloads, convert course detail pages to Server Components with `next/image`, and eliminate hydration mismatches.

**Independent Test**: Load `/courses` to confirm ratings and student counts derive from verified database records. View student dashboard to confirm real "Continue Learning" progress card. Check mobile navigation to verify cart badge renders exclusively on cart icon. Generate PDF certificate on `/dashboard/certificates` and test public verify route `/certificate/[id]`. Verify zero console hydration warnings on `/cart/complete`.

### Tests for User Story 5

- [X] T047 [P] [US5] Component and SSR rendering tests for course catalog ratings, mobile navigation badges, and certificate generation in `apps/web/tests/components/dashboard-catalog.test.tsx`

### Implementation for User Story 5

- [X] T048 [US5] Derive course card ratings and student enrollment counts on `/courses` strictly from verified database records (`manualRating`, approved comments, and confirmed orders) in `apps/web/src/app/(default)/courses/page.tsx`
- [X] T049 [P] [US5] Replace hardcoded placeholder live classes with active student "Continue Learning" progress card and real announcements in `apps/web/src/app/(dashboard)/dashboard/page.tsx`
- [X] T050 [P] [US5] Render cart badge strictly on cart icon, removing duplicate overlapping badge from notification bell in `apps/web/src/components/navigation.tsx`
- [X] T051 [P] [US5] Implement PDF certificate generation using `pdf-lib` on `/dashboard/certificates` in `apps/web/src/app/(dashboard)/dashboard/certificates/CertificatesClient.tsx`
- [X] T052 [P] [US5] Create public certificate verification page resolving certificate validity by verification hash in `apps/web/src/app/(default)/certificate/[id]/page.tsx`
- [X] T053 [P] [US5] Convert `/courses/[id]` to React Server Component using `next/image` with optimized LCP and serialized client props in `apps/web/src/app/(default)/courses/[id]/page.tsx`
- [X] T054 [P] [US5] Replace blanket `force-dynamic` with ISR (`revalidate = 3600`) and cache tag revalidation on public marketing pages in `apps/web/src/app/(default)/page.tsx`
- [X] T055 [P] [US5] Deduplicate client `/api/auth/session` and `/api/settings` calls by providing global state via layout context in `apps/web/src/context/layout-context.tsx`
- [X] T056 [P] [US5] Generate confetti visual effect coordinates deterministically post-hydration in `apps/web/src/app/(default)/cart/complete/page.tsx`

**Checkpoint**: Student dashboard, public catalog, certificate issuance, and UI stability verified

---

## Phase 8: User Story 6 - Structured Metadata, Search Discovery & Web Standards (Priority: P3)

**Goal**: Expose rich OpenGraph tags, expand sitemap to all published educational products, eliminate conflicting robots files, point JSON-LD social links to official Iranian profiles, and preload Persian fonts without FOUT.

**Independent Test**: Crawl `/sitemap.xml` to verify inclusion of courses, books, podcasts, and bundles with zero 404 links. Inspect `/robots.txt` to confirm dynamic handler serves directives. Check `<head>` of `/courses/[id]` for OpenGraph metadata and JSON-LD schema. Verify `IRANSansWeb(FaNum)` font preloads via `next/font/local`.

### Tests for User Story 6

- [X] T057 [P] [US6] Unit tests for dynamic sitemap generation, robots directives, and metadata extraction in `apps/web/tests/seo/metadata.test.ts`

### Implementation for User Story 6

- [X] T058 [US6] Point JSON-LD `EducationalOrganization` `sameAs` array to Jahat's official Iranian platforms (Bale, Eitaa, Rubika, Telegram, LinkedIn) in `apps/web/src/components/seo/JsonLd.tsx`
- [X] T059 [P] [US6] Expand `sitemap.ts` to index all active `Product` types (`COURSE`, `BOOK`, `PODCAST`, `BUNDLE`) and remove dead `/certificate` route in `apps/web/src/app/sitemap.ts`
- [X] T060 [P] [US6] Delete obsolete static `apps/web/public/robots.txt` and configure crawler rules exclusively in `apps/web/src/app/robots.ts`
- [X] T061 [P] [US6] Export dynamic `generateMetadata()` for courses and products generating titles, descriptions, and OpenGraph image cards in `apps/web/src/app/(default)/courses/[id]/page.tsx` and `apps/web/src/app/(default)/products/[id]/page.tsx`
- [X] T062 [P] [US6] Configure Persian font preloading using `next/font/local` for `IRANSansWeb(FaNum)` weights in `apps/web/src/app/layout.tsx`

**Checkpoint**: SEO discoverability, social link cards, dynamic sitemaps, and zero-FOUT typography ready

---

## Phase 9: User Story 7 - Consolidated Root Architecture, Clean Dependencies & Strict Build Gates (Priority: P4)

**Goal**: Consolidate route-group layouts into a single root `<html><body>` to enable instant SPA navigation, enable strict React and TypeScript build gates, prune duplicate dependencies, clean up root artifacts, sanitize HTML in MDX, and fix server-side logout.

**Independent Test**: Navigate between `/`, `/blog`, `/login`, and `/dashboard` confirming seamless SPA transitions without full page reloads. Run `pnpm --filter @jahat/web check` with `typescript.ignoreBuildErrors: false` and verify 0 errors. Verify pruned packages are absent from `package.json`. Test `POST /api/auth/logout` verifies cookie cleanup.

### Tests for User Story 7

- [X] T063 [P] [US7] E2E navigation test verifying SPA transitions across route groups without full page reloads in `apps/web/tests/e2e/root-navigation.spec.ts`

### Implementation for User Story 7

- [X] T064 [US7] Create single root `<html><body dir="rtl">` layout with font variables, metadata, and global providers in `apps/web/src/app/layout.tsx`
- [X] T065 [P] [US7] Refactor nested route-group layouts (`(default)/layout.tsx`, `(auth)/layout.tsx`, `(blog)/layout.tsx`, `(dashboard)/layout.tsx`, `(learn)/layout.tsx`, `(admin)/layout.tsx`) into UI shells stripping duplicate `<html>` and `<body>` tags in `apps/web/src/app/`
- [X] T066 [P] [US7] Sanitize raw HTML in `MDXRenderer.tsx` using `sanitize-html` to prevent stored XSS attacks in `apps/web/src/components/mdx/MDXRenderer.tsx`
- [X] T067 [P] [US7] Enable React Strict Mode (`reactStrictMode: true`) and strict TypeScript build check (`typescript.ignoreBuildErrors: false`) in `apps/web/next.config.ts`
- [X] T068 [P] [US7] Prune redundant duplicate dependencies (`bcryptjs`, `jsonwebtoken`, `@next-auth/prisma-adapter`, `@libsql/client`, `@prisma/adapter-libsql`, `classnames`, `zarinpal-nodejs`) from `apps/web/package.json`
- [X] T069 [P] [US7] Clean up orphaned root directories (`/src`, `/db`) and obsolete root lockfiles, and configure Tailwind CSS content paths in `apps/web/tailwind.config.ts`
- [X] T070 [P] [US7] Invoke server-side NextAuth `signOut` and clean authentication cookies in `apps/web/src/app/api/auth/logout/route.ts`

**Checkpoint**: Clean monorepo structure, single root layout, fast SPA navigation, and strict type checking enforced

---

## Phase 10: Polish, Quality Gates & Zero-Mock Verification

**Purpose**: Monorepo verification, accessibility audits, and Zero-Mock compliance across all 50 improvements

- [X] T071 [P] Audit WCAG 2.2 AA accessibility, touch targets (>=48x48px), and color contrast (>=4.5:1) in `apps/web/src/components/`
- [X] T072 [P] Verify strict LTR seekbar and KaTeX mathematical formula isolation on all Persian RTL pages
- [X] T073 [P] Verify all student and admin views implement 4 Zero-Mock states (Loading shimmer, Empty state, Error retry, Offline support)
- [X] T074 Execute full monorepo type checks and lint suites: `pnpm --filter @jahat/web check` and `turbo run check`
- [X] T075 Execute automated test suites: `pnpm --filter @jahat/web test` and Playwright E2E suites in `apps/web/tests/`
- [X] T076 Run complete quickstart validation walkthrough in `specs/002-web-audit-improvements/quickstart.md`

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    Phase1[Phase 1: Setup & Shared Contracts] --> Phase2[Phase 2: Foundational Infrastructure & Schema]
    Phase2 --> Phase3[Phase 3: US1 - Bulletproof Checkout & Bundles MVP]
    Phase2 --> Phase4[Phase 4: US2 - Protected Video Streaming & Study Stage]
    Phase2 --> Phase5[Phase 5: US3 - Frictionless Auth & Profile Management]
    Phase2 --> Phase6[Phase 6: US4 - High-Throughput Media & Server Resilience]
    Phase3 --> Phase7[Phase 7: US5 - Authentic Dashboard & Catalog SSR]
    Phase5 --> Phase7
    Phase2 --> Phase8[Phase 8: US6 - Metadata, Sitemap & Web Standards]
    Phase2 --> Phase9[Phase 9: US7 - Root Architecture & Build Gates]
    Phase3 --> Phase10[Phase 10: Polish & Zero-Mock Verification]
    Phase4 --> Phase10
    Phase5 --> Phase10
    Phase6 --> Phase10
    Phase7 --> Phase10
    Phase8 --> Phase10
    Phase9 --> Phase10
```

### Phase Dependencies

- **Setup (Phase 1)**: Independent; starts immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 completion; blocks all user stories.
- **User Stories (Phases 3–9)**: Depend on Phase 2 completion.
  - **US1 (Phase 3 - MVP)**: Can start immediately after Phase 2.
  - **US2 (Phase 4)**: Can proceed in parallel with US1.
  - **US3 (Phase 5)**: Can proceed in parallel with US1/US2.
  - **US4 (Phase 6)**: Can proceed in parallel after Phase 2.
  - **US5 (Phase 7)**: Builds upon order fulfillment (US1) and auth context (US3).
  - **US6 (Phase 8)**: Independent public SEO layer; can proceed in parallel after Phase 2.
  - **US7 (Phase 9)**: Root layout consolidation and dependency pruning; can proceed in parallel after Phase 2.
- **Polish (Phase 10)**: Depends on all user stories being implemented.

---

## Parallel Execution Opportunities per User Story

### User Story 1 (Checkout & Bundles)
- T010 (Test suite) can be written in parallel with T012 (Cart pricing), T013 (Duplicate checks), T014 (Coupon validation), T016 (Cart UI quantity locks), T017 (Cart store), T018 (Bundle enrollment helper), and T019 (Course detail badge).

### User Story 2 (Streaming & Workstation)
- T021 (Test suite), T023 (Playlist check), T024 (HLS watch page), T025 (Clean chapters), T026 (Notes API), T028 (Transcript parser), T029 (Progress throttle), T030 (Checkpoint quiz), T031 (Auto-advance duration), and T032 (PiP / Hotkeys) can all execute in parallel once Phase 2 is complete.

### User Story 3 (Auth & Profile)
- T033 (Auth tests), T035 (Contact rate limiting), T036 (Redirect sanitization), T038 (Register route), and T039 (2-step mobile OTP) can be implemented concurrently.

### User Story 4 (Media Streaming & S3)
- T041 (Media tests), T043 (Upload MIME whitelist), T044 (Cron secret check), T045 (Staff permission guard), and T046 (Rating aggregation) can be implemented in parallel.

### User Story 5 (Dashboard & Catalog SSR)
- T047 (Component tests), T049 (Dashboard progress), T050 (Mobile nav cart badge), T051 (PDF certificates), T052 (Verify page), T053 (Course detail Server Component), T054 (ISR revalidation), T055 (Layout context), and T056 (Confetti SSR fix) can all execute concurrently.

### User Story 6 (SEO & Standards)
- T057 (SEO tests), T059 (Sitemap expansion), T060 (Robots cleanup), T061 (generateMetadata), and T062 (Font preloading) can execute concurrently.

### User Story 7 (Architecture & Strict Build)
- T063 (E2E navigation tests), T065 (Route shell refactoring), T066 (MDX sanitization), T067 (Next.js strict config), T068 (Package pruning), T069 (Directory cleanup), and T070 (SignOut fix) can run concurrently.

---

## Implementation Strategy & MVP Scope

1. **MVP Increment (Phases 1–3)**: Deliver User Story 1 (T001–T020). Protects platform revenue, stops IDOR leaks on customer order details, accurately calculates promotional discounts, prevents duplicate purchases, locks cart quantities, atomically redeems coupons, and grants full access to bundled courses.
2. **Streaming & Workstation Increment (Phase 4)**: Deliver User Story 2 (T021–T032). Locks down intellectual property via AES-128 HLS key authorization, eliminates misleading dummy news chapters, and provides cross-device synchronized student notes and concept check quizzes.
3. **Security, Media & Auth Hardening (Phases 5–6)**: Deliver User Stories 3 & 4 (T033–T046). Shields OTP endpoints with Redis rate limiting, enforces byte-range HTTP 206 streaming from S3 without RAM buffering, restricts file uploads, and protects cron endpoints.
4. **UX, SEO & Root Architecture (Phases 7–9)**: Deliver User Stories 5, 6 & 7 (T047–T070). Replaces fake mock classes with authentic student progress, consolidates Next.js root layout for instant SPA transitions, updates Iranian social schema in JSON-LD, and enforces strict TypeScript compilation.
5. **Quality Gate Verification (Phase 10)**: Execute automated test suites, accessibility audits (touch targets >=48px, contrast >=4.5:1), and the complete quickstart validation walkthrough (T071–T076).
