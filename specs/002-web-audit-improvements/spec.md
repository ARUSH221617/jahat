# Feature Specification: Jahat Web Platform Hardening & Comprehensive Quality Overhaul

**Feature Branch**: `002-web-audit-improvements`

**Created**: 2026-10-19

**Status**: Ready for Review

**Input**: User description: "50 Concrete Improvements for the Jahat Website (`apps/web`)" (Source: `jahat_website_50_improvements.md`)

---

## Executive Summary

This feature specification synthesizes 50 critical code-level audit findings across `apps/web` into an actionable, prioritized engineering specification for the Jahat Educational Platform. The improvements span seven strategic pillars:

1. **Security, Authentication & Access Control** (Items #1–#10)
2. **Payments, Orders & E-Commerce Logic** (Items #11–#17)
3. **Student Learning Experience & Video Delivery** (Items #18–#25)
4. **Frontend UX, RTL & UI Stability** (Items #26–#33)
5. **Performance, Caching & Database Optimization** (Items #34–#40)
6. **SEO, Metadata & Web Standards** (Items #41–#45)
7. **Architecture, Build & Code Quality** (Items #46–#50)

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bulletproof Checkout, Accurate Discounts & Bundle Fulfillment (Priority: P1) 🎯 MVP

A student browses the Jahat courses catalog, selects a discounted math course or comprehensive bundle, applies a valid coupon code, completes checkout through the ZarinPal payment gateway, and is immediately redirected to a verified order completion screen. The student receives verified access to all included courses without risking duplicate charges, premature coupon exhaustion, or unauthorized access to order records.

**Why this priority**: The integrity of order placement, payment verification, and enrollment fulfillment directly impacts platform revenue, legal compliance, and student trust. Ensuring that prices billed match prices displayed, protecting customer PII from IDOR leaks, and preventing double purchases are foundational requirements.

**Independent Test**: Can be tested independently by logging in as a student, adding a course with a promotional discount to the cart, applying a single-use coupon, verifying that digital cart quantities remain locked to 1, completing payment simulation, and verifying that:
1. Unauthenticated requests to `/api/orders/[id]` are rejected with 401.
2. The order price exactly matches the catalog discount price.
3. The coupon usage count increments only upon verified payment confirmation.
4. The user cannot re-purchase the same course or bundle.
5. All courses inside a purchased bundle immediately show up in the student's dashboard syllabus and allow video streaming.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor or a user without matching ownership, **When** they make a `GET /api/orders/[id]` request, **Then** the system rejects the request with HTTP 401 (or HTTP 403 for non-owners/non-admins) and leaks no buyer PII.
2. **Given** a course displaying a promotional discount (`discountPrice` or `discountPercent` in `course.features`), **When** an order is created via `POST /api/orders`, **Then** the billed total precisely reflects the discounted price rather than reverting to the base price.
3. **Given** a student who has already completed a purchase for a course or bundle, **When** they visit the course page or attempt to add it to their cart, **Then** the interface displays an active enrollment badge with a "مشاهده دوره" button and `POST /api/orders` rejects redundant purchase attempts.
4. **Given** a digital product (`COURSE`, `BOOK`, `PODCAST`, `BUNDLE`) in the cart, **When** the user views the cart, **Then** quantity increment/decrement controls are disabled/hidden, locking item quantity to 1.
5. **Given** a student applying a coupon code during checkout, **When** the order is initiated in `PENDING` state, **Then** the coupon usage count is NOT incremented until payment callback verifies success via atomic database update.
6. **Given** a payment callback triggered by ZarinPal, **When** `/api/payment/callback` executes, **Then** it validates both `orderId` and `authority` strictly against the database record and handles currency normalization (IRR vs. IRT) without double conversion.
7. **Given** an abandoned `PENDING` order older than 2 hours, **When** the automated reconciliation job executes, **Then** it verifies unverified requests against ZarinPal and marks expired abandoned orders accordingly.

---

### User Story 2 - Protected High-Definition Video Streaming & Interactive Study Stage (Priority: P1)

An enrolled student navigates to a lesson in the Jahat learning workstation (`/dashboard/learn/[slug]` or `/watch/[videoId]`). The player streams encrypted AES-128 HLS video segments with authorized key delivery, displays real curriculum-aligned chapter markers, renders interactive self-check quizzes at key timestamps, auto-saves student notes to the database, and throttles playback progress synchronization.

**Why this priority**: Jahat's pedagogical foundation relies on focused, distraction-free video instruction coupled with active recall. Eliminating hardcoded dummy news chapters, securing intellectual property via encrypted HLS playlists, and enabling persistent note-taking directly determine student educational outcomes.

**Independent Test**: Can be tested independently by logging in as an enrolled student, streaming a lesson video, verifying that non-enrolled users are denied HLS keys on `/api/v1/media/key`, taking a timestamped note, navigating across devices, verifying note persistence from the database, answering an in-video checkpoint question, and verifying playback resumption on page reload.

**Acceptance Scenarios**:

1. **Given** a user requesting an AES-128 decryption key via `GET /api/v1/media/key`, **When** the user is not authenticated or has not purchased the course (and the lesson is not marked `isFreePreview`), **Then** the endpoint rejects the request with HTTP 403 in all environments including non-production.
2. **Given** a request to `GET /api/v1/media/playlist`, **When** the caller does not have an active enrollment or free-preview grant, **Then** the system refuses to mint an encrypted playlist or signed key URL.
3. **Given** a student opening a math lesson in `VideoStage.tsx`, **When** the lesson contains no custom video chapters, **Then** the timeline displays only clean, actual video progress with no mock tech or political news chapter markers.
4. **Given** an available encrypted HLS stream (`mediaAsset.hlsMasterUrl`), **When** `/watch/[videoId]` loads, **Then** the player consumes the packaged HLS playlist rather than falling back to an unencrypted raw video URL.
5. **Given** a student creating or editing a timestamped note in `WorkstationTabs.tsx`, **When** the note is saved, **Then** it is persisted to the database via API and synced across all student devices.
6. **Given** continuous video playback, **When** progress updates are emitted, **Then** they are throttled to 15–30 second intervals, and tab closure triggers `navigator.sendBeacon` to preserve the student's exact resume timestamp.
7. **Given** a lesson configured with concept check questions, **When** playback reaches the checkpoint timestamp, **Then** playback pauses, prompts the student with KaTeX-rendered math questions, and resumes upon submission.
8. **Given** a lesson ending and auto-advancing, **When** `AutoAdvanceOverlay.tsx` displays the upcoming lesson duration, **Then** the duration is formatted accurately in minutes (e.g., "15 دقیقه" rather than "0 دقیقه").
9. **Given** an active video player, **When** the student presses standard hotkeys (Space/K for play/pause, J/L or Arrow keys for ±10s seek, M for mute, F for fullscreen) or toggles Picture-in-Picture, **Then** the player responds immediately without triggering hotkeys while typing in input/textarea elements.

---

### User Story 3 - Secure, Frictionless Authentication & User Profile Management (Priority: P2)

A new or returning student visits the Jahat platform, enters their Iranian mobile phone number in a unified login/register screen, receives an OTP SMS with automatic WebOTP autofill, completes authentication, and is safely redirected to their intended destination without open redirect risks. The user can update their personal settings smoothly without unexpected page reloads or unverified phone number changes.

**Why this priority**: Authentication is the front door of the platform. Eliminating friction between login and registration, stopping SMS pumping attacks via rate limiting, preventing account lockouts, and securing redirect parameters are critical for student onboarding.

**Independent Test**: Can be tested independently by entering a mobile phone number on `/login`, verifying automatic detection of new vs. existing user, confirming that rapid OTP requests trigger Redis rate limiting, verifying that `redirectUrl` rejects external URLs, verifying that phone number modification in profile settings requires two-step OTP verification, and verifying that profile updates refresh session state smoothly without full-page reloads.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor, **When** they access `/login` or `/register`, **Then** the interface presents a unified OTP flow that routes new users through registration and existing users through login without requiring manual page hopping.
2. **Given** the OTP input field on supported mobile browsers, **When** the SMS arrives, **Then** the WebOTP API (`autocomplete="one-time-code"`) allows one-tap autofill.
3. **Given** a login attempt with a `redirectUrl` parameter, **When** the redirect parameter contains an external host or protocol relative path (e.g. `//evil.com` or `https://malicious.com`), **Then** the client sanitizes the parameter and redirects only to internal relative paths starting with a single `/`.
4. **Given** repeated requests to `/api/auth/send-otp` or `/api/contact`, **When** request frequency exceeds thresholds (e.g., >3 per 5 minutes per phone/IP for OTP), **Then** the Redis rate limiter returns HTTP 429 Too Many Requests.
5. **Given** a student attempting to change their mobile phone number in `/dashboard/settings`, **When** they submit a new mobile number, **Then** the system requires verification of the new number via OTP before committing changes to `db.user.mobile`.
6. **Given** a student saving profile information in `SettingsClient.tsx`, **When** the update succeeds, **Then** the application triggers `router.refresh()` and NextAuth session update, preserving success toasts without an intrusive `window.location.reload()`.
7. **Given** a user signing out, **When** `POST /api/auth/logout` is called, **Then** it invokes the server-side NextAuth `signOut` handler and cleans up cookies completely.

---

### User Story 4 - High-Throughput Media Streaming, S3 Storage Efficiency & Server Resilience (Priority: P2)

A student streams course videos, downloads lesson attachments, or accesses course PDFs. The media API handles HTTP Range requests (HTTP 206 Partial Content), streams chunks directly to the browser without buffering full files into Node.js heap memory, and uses persistent S3 and permission cache connections. Non-admin users are strictly prevented from uploading executable files or triggering unauthorized video transcode jobs.

**Why this priority**: Buffering full video files or large PDFs into Node.js memory leads to memory leaks and `ENOMEM` crashes under concurrent student usage. Proper byte-range streaming, connection pooling, and strict upload MIME whitelisting are non-negotiable for system availability and security.

**Independent Test**: Can be tested independently by issuing an HTTP Range request for a media file via `/api/media/[...key]`, confirming HTTP 206 response headers and partial stream delivery, verifying that S3 client instances are reused across requests, testing file uploads to ensure non-whitelisted MIME types are rejected, and verifying that non-admin requests to `/api/v1/media/upload-url` and `/api/v1/media/encode` are rejected.

**Acceptance Scenarios**:

1. **Given** a client requesting media via `GET /api/media/[...key]` with a `Range` header, **When** the requested file is not an `.m3u8` manifest, **Then** the server forwards the range to S3, returns HTTP 206 Partial Content with proper `Content-Range`, and streams the response directly via `TransformToWebStream()` without buffering the full file into Node.js RAM.
2. **Given** repeated media requests, **When** the server communicates with S3, **Then** it reuses a cached `S3Client` singleton rather than querying `db.setting` and instantiating a new client on every request.
3. **Given** a non-admin student calling `POST /api/upload`, **When** the request specifies file types outside the allowed whitelist (`image/jpeg`, `image/png`, `image/webp`) or excessive file sizes, **Then** the endpoint rejects the request with HTTP 400.
4. **Given** scheduled cron endpoints (`/api/cron/*`), **When** requests arrive without a valid `Bearer ${CRON_SECRET}`, **Then** the endpoint fails closed with HTTP 401 in all production environments.
5. **Given** calls to `/api/v1/media/upload-url` or `/api/v1/media/encode`, **When** the authenticated user lacks administrative or media-management permissions, **Then** access is denied with HTTP 403.
6. **Given** administrative route and staff permission evaluation in `proxy.ts` and `lib/permissions.ts`, **When** checking permissions, **Then** the system utilizes an in-memory or Redis-cached permission map with a short TTL to prevent repeated database queries.
7. **Given** course rating calculations in `/api/courses/[id]`, **When** computing averages and comment counts, **Then** the database uses native `db.comment.aggregate` rather than loading all raw rows into application memory.
8. **Given** production server execution, **When** the Prisma Client executes database queries, **Then** verbose `["query"]` logging is disabled and `globalForPrisma.prisma` is safely maintained across invocations.

---

### User Story 5 - Authentic Student Dashboard, Public Catalog SSR & Design System Polish (Priority: P3)

A prospective student visits `/courses` and `/courses/[id]` to explore the curriculum. Course cards display genuine ratings and enrollment numbers, and course detail pages render server-side with optimized images and zero layout shift. Enrolled students accessing `/dashboard` see their actual "Continue Learning" progress and relevant math curriculum webinars instead of placeholder mock classes.

**Why this priority**: Eliminates deceptive placeholder statistics, aligns with Jahat's core motto ("النجاح فی الصدق"), removes irrelevant placeholder data, and delivers fast, search-engine-friendly, accessible UI experiences.

**Independent Test**: Can be tested independently by loading `/courses`, verifying that ratings and student counts derive from actual database records (or remain gracefully hidden when empty), loading `/courses/[id]` with JavaScript disabled to confirm server rendering and OpenGraph tags, navigating the student dashboard to verify real learning cards, verifying that mobile navigation bell icon does not show overlapping cart badges, and testing certificate PDF download.

**Acceptance Scenarios**:

1. **Given** the courses catalog at `/courses`, **When** course cards are rendered, **Then** ratings and enrollment counts derive strictly from verified database records (`courseExtension.manualRating` / approved comments and actual orders), without synthetic ASCII hash calculations.
2. **Given** a student logging into `/dashboard`, **When** viewing the dashboard overview, **Then** hardcoded Excel/Web design mock classes are replaced with the student's active "Continue Learning" course card and genuine academic announcements.
3. **Given** a user viewing mobile navigation in `navigation.tsx`, **When** items are in the cart and unread notifications exist, **Then** the notification bell displays only the unread notification badge, while the cart badge is rendered strictly on the cart icon.
4. **Given** a student on `/dashboard/certificates`, **When** they click "دانلود نسخه PDF", **Then** the system triggers PDF generation using `pdf-lib` (or print stylesheet), and the public verification route `/certificate/[id]` resolves certificate validity.
5. **Given** the course landing page `/courses/[id]`, **When** requested by a browser or crawler, **Then** the page executes as a React Server Component using `next/image` for course artwork and passes serialized data to interactive client islands.
6. **Given** celebration screens (such as `/cart/complete` or `/cart/error`), **When** confetti elements render, **Then** coordinate positions are generated deterministically or post-hydration to prevent React SSR hydration mismatches.
7. **Given** public landing and catalog pages, **When** global settings and user session are needed, **Then** data is provided via server layout context rather than firing redundant duplicate client-side fetches.
8. **Given** Persian RTL typography rendering across the site, **When** pages load, **Then** `IRANSansWeb(FaNum)` font files are preloaded via `next/font/local` to eliminate font flash (FOUT).

---

### User Story 6 - Structured Metadata, Search Discovery & Web Standards (Priority: P3)

Search engine bots and social media platforms (Bale, Eitaa, Telegram, Google) crawl Jahat's public pages. Every course, product, blog post, and bundle serves tailored OpenGraph tags, canonical URLs, and valid Iranian social profiles in JSON-LD. The sitemap dynamically lists all available educational products while crawler policies are cleanly controlled through Next.js `robots.ts`.

**Why this priority**: Educational content discovery drives organic growth. Social link sharing on domestic messaging platforms requires accurate preview cards, and search engines require authoritative sitemaps without dead ends or contradictory robot files.

**Independent Test**: Can be tested independently by inspecting generated metadata on `/courses/[id]` and `/products/[id]`, validating structured JSON-LD schemas against schema.org validators, checking `/sitemap.xml` for all product types and valid URLs, and verifying `/robots.txt` output.

**Acceptance Scenarios**:

1. **Given** structured data markup on public layouts, **When** JSON-LD `EducationalOrganization` is rendered, **Then** `sameAs` links point to Jahat's official verified social handles (Bale, Eitaa, Rubika, Telegram, LinkedIn) rather than placeholder international profiles.
2. **Given** requests to `/sitemap.xml`, **When** the sitemap is generated, **Then** it indexes all active `Product` entities (`COURSE`, `BOOK`, `PODCAST`, `BUNDLE`), maps URLs to their respective routes, and excludes nonexistent `/certificate` pages.
3. **Given** search crawler requests for `/robots.txt`, **When** handled by Next.js, **Then** only the dynamic `src/app/robots.ts` handles responses, with conflicting static `public/robots.txt` removed.
4. **Given** a course or product URL shared on messaging platforms, **When** the link preview is fetched, **Then** dynamic `generateMetadata()` provides the title, description, thumbnail, and canonical URL.

---

### User Story 7 - Consolidated Root Architecture, Clean Dependencies & Strict Build Gates (Priority: P4)

Developers building and maintaining the Jahat web application work in a clean, unified Next.js architecture with a single root `<html><body>` layout. Client-side navigation across sections is instantaneous without browser reloads, obsolete packages and duplicate repository files are removed, and strict TypeScript and React strict mode gates protect production builds from regressions.

**Why this priority**: Eliminates developer friction, drastically improves client navigation speed, reduces Docker image footprint, and prevents runtime type errors and unhandled exceptions from slipping into production.

**Independent Test**: Can be tested independently by navigating between `/` (`(default)`), `/blog`, `/login`, and `/dashboard` confirming seamless client-side SPA navigation without full browser reloads, running `pnpm --filter @jahat/web check` with `ignoreBuildErrors: false`, and verifying that pruned dependencies are absent from `node_modules`.

**Acceptance Scenarios**:

1. **Given** navigation between different application sections (`/`, `/blog`, `/login`, `/dashboard`), **When** a user clicks internal links, **Then** Next.js executes client-side page transitions without destroying the DOM root or triggering full browser page reloads.
2. **Given** markdown content rendered via `MDXRenderer.tsx`, **When** user-generated or dynamic content is parsed, **Then** all raw HTML is sanitized using `sanitize-html` to prevent stored XSS attacks.
3. **Given** application build configuration in `next.config.ts`, **When** running production builds, **Then** `reactStrictMode` is set to `true` and `typescript.ignoreBuildErrors` is set to `false`.
4. **Given** `apps/web/package.json`, **When** dependencies are reviewed, **Then** redundant duplicate libraries (`bcryptjs`, `jsonwebtoken`, `@next-auth/prisma-adapter`, `@libsql/client`, `@prisma/adapter-libsql`, `classnames`, `zarinpal-nodejs`) are pruned.
5. **Given** the workspace root, **When** auditing project structure, **Then** obsolete root directories (`/src`, `/db`) and redundant `package-lock.json` are cleanly removed, and Tailwind CSS scans `./src/**/*.{ts,tsx,mdx}`.

---

### Edge Cases

- **Intermittent Network Disconnection During Video Playback**: If network drops while a student is watching a video, the player buffers gracefully, retains the local timestamp, and retries progress sync when connection is restored.
- **Bi-Directional Mathematical Formula Isolation**: In Persian RTL text, all embedded KaTeX equations, English code snippets, and variable names must be wrapped in `<bdi>` or LTR containers to prevent punctuation jumping.
- **Simultaneous Single-Use Coupon Redemption**: If two users attempt to redeem the last available usage of a coupon concurrently, atomic conditional database updates guarantee that only one succeeds.
- **ZarinPal Callback Tampering**: If query parameters on payment callback are modified (e.g., mismatched `orderId` and `authority`), the verification route rejects the request and marks no order as paid.
- **Seeking in Non-HLS Large Media Files**: When seeking across large video or audio files, the media proxy must handle HTTP 206 byte ranges without reading the full file into memory.
- **Sudden Tab Closure / Page Unload**: In-flight video progress updates must dispatch via `navigator.sendBeacon` to prevent loss of completion status.
- **Expired Device Session During HLS Key Fetching**: When an encrypted segment requests a key with an expired or unauthorized session, the key endpoint returns HTTP 403 and prompts the client to renew credentials.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Pillar 1: Security, Authentication & Access Control
- **FR-001**: System MUST require valid user authentication before serving order details on `GET /api/orders/[id]`, and MUST verify that the authenticated user owns the order or possesses administrative privileges.
- **FR-002**: System MUST sanitize all raw HTML and markdown content rendered in `MDXRenderer.tsx` using `sanitize-html` before passing content to `ReactMarkdown` or fallback HTML containers.
- **FR-003**: System MUST validate `redirectUrl` query parameters on `/login` and `/register`, allowing only relative internal URLs starting with a single `/`.
- **FR-004**: System MUST verify that a user has an active, paid enrollment (`SUCCESS` order) for the course containing the target lesson (or that `lesson.isFreePreview === true`) before delivering AES-128 decryption keys via `GET /api/v1/media/key`.
- **FR-005**: System MUST enforce course ownership verification before generating encrypted HLS playlists in `GET /api/v1/media/playlist`.
- **FR-006**: System MUST require two-step OTP verification before updating a user's primary mobile phone number in `PUT /api/user/profile`.
- **FR-007**: System MUST enforce Redis-backed rate limiting on `/api/auth/send-otp`, `/api/auth/verify-otp`, and `/api/contact` based on client IP and normalized phone number.
- **FR-008**: System MUST restrict uploaded file MIME types on `POST /api/upload` to an approved whitelist (`image/jpeg`, `image/png`, `image/webp`), enforce maximum size boundaries, and serve user files with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
- **FR-009**: System MUST fail closed and require a valid `Bearer ${CRON_SECRET}` header unconditionally on all cron endpoints (`/api/cron/*`).
- **FR-010**: System MUST restrict `/api/v1/media/upload-url` and `/api/v1/media/encode` to authenticated users holding explicit `media.access` or `courses.access` administrative permissions.

#### Pillar 2: Payments, Orders & E-Commerce Logic
- **FR-011**: System MUST calculate order pricing in `POST /api/orders` honoring course-level promotional discounts (`discountPrice` / `discountPercent` in `course.features`).
- **FR-012**: System MUST check existing `SUCCESS` orders and prevent students from re-purchasing courses or bundles they already own.
- **FR-013**: System MUST include courses acquired through `BUNDLE` orders when evaluating course counts in the dashboard layout and verifying ownership on `/watch/[videoId]`.
- **FR-014**: System MUST increment coupon usage atomically inside `/api/payment/callback` upon verified successful payment (or immediate 100% discount fulfillment), preventing usage loss on abandoned checkouts.
- **FR-015**: System MUST restrict cart item quantities to `1` for all digital products (`COURSE`, `BOOK`, `PODCAST`, `BUNDLE`).
- **FR-016**: System MUST query payment callback orders strictly by matching both `orderId` and `authority`, and normalize currency amounts according to system currency settings without double-division.
- **FR-017**: System MUST provide an automated payment reconciliation job that checks unverified requests with ZarinPal and marks abandoned `PENDING` orders older than 2 hours as expired.

#### Pillar 3: Student Learning Experience & Video Delivery
- **FR-018**: System MUST display video chapter markers in `VideoStage.tsx` only when real chapters exist on the lesson, removing all fallback dummy news chapters.
- **FR-019**: System MUST stream encrypted AES-128 HLS playlists on `/watch/[videoId]` whenever an HLS package is available.
- **FR-020**: System MUST persist student timestamped lesson notes to the PostgreSQL database with cross-device synchronization.
- **FR-021**: System MUST parse WebVTT/SRT timing cues during video transcript ingestion to preserve accurate segment timestamps.
- **FR-022**: System MUST throttle lesson progress updates to 15–30 second intervals during playback and dispatch final exit timestamps via `navigator.sendBeacon`.
- **FR-023**: System MUST pause playback and render interactive math self-check questions at configured timestamps during lesson playback.
- **FR-024**: System MUST display lesson durations consistently in minutes across auto-advance overlays and lesson cards.
- **FR-025**: System MUST support standard keyboard shortcuts and Picture-in-Picture mode in `VideoPlayer.tsx`, bypassing shortcuts when text inputs are focused.

#### Pillar 4: Frontend UX, RTL & UI Stability
- **FR-026**: System MUST display genuine course ratings and student enrollment numbers on `/courses` derived from verified database records.
- **FR-027**: System MUST replace hardcoded mock live classes on the student dashboard with genuine student progress and curriculum announcements.
- **FR-028**: System MUST render cart badges exclusively on the cart icon, removing duplicate overlapping badges from the notification bell in mobile navigation.
- **FR-029**: System MUST support PDF certificate downloads on `/dashboard/certificates` and provide a public certificate verification route.
- **FR-030**: System MUST refresh user session and server components via `router.refresh()` in profile settings rather than performing a full window reload.
- **FR-031**: System MUST provide a unified phone-number login/register screen with WebOTP autofill support.
- **FR-032**: System MUST render `/courses/[id]` as a React Server Component with Next.js image optimization and fast Largest Contentful Paint.
- **FR-033**: System MUST generate confetti visual effects deterministically or post-hydration to eliminate React SSR hydration mismatches.

#### Pillar 5: Performance, Caching & Database Optimization
- **FR-034**: System MUST support HTTP 206 Partial Content byte ranges and stream S3 media responses directly without buffering complete files in memory.
- **FR-035**: System MUST replace blanket `force-dynamic` exports on public marketing pages with Incremental Static Regeneration (ISR) and tag revalidation.
- **FR-036**: System MUST share session and platform settings via layout context or cached query hooks, eliminating duplicate client fetches on page load.
- **FR-037**: System MUST maintain a cached `S3Client` singleton with reusable connection pooling.
- **FR-038**: System MUST cache dynamic role permission maps with a 60-second TTL to avoid database lookups on every staff request.
- **FR-039**: System MUST compute course rating averages using PostgreSQL `db.comment.aggregate`.
- **FR-040**: System MUST disable verbose query logging on Prisma Client in production environments and assign `globalForPrisma.prisma` consistently.

#### Pillar 6: SEO, Metadata & Web Standards
- **FR-041**: System MUST reference Jahat's official Iranian social media profiles in JSON-LD `EducationalOrganization` structured data.
- **FR-042**: System MUST generate a comprehensive `sitemap.xml` including all published courses, books, podcasts, and bundles.
- **FR-043**: System MUST manage crawler directives exclusively through dynamic `src/app/robots.ts`, removing conflicting static `public/robots.txt`.
- **FR-044**: System MUST export dynamic `generateMetadata()` on `/courses/[id]` and `/products/[id]` providing OpenGraph images, titles, and descriptions.
- **FR-045**: System MUST preload primary `IRANSansWeb(FaNum)` font weights via `next/font/local` to eliminate font flash.

#### Pillar 7: Architecture, Build & Code Quality
- **FR-046**: System MUST enable React Strict Mode (`reactStrictMode: true`) and enforce strict TypeScript compilation (`typescript.ignoreBuildErrors: false`).
- **FR-047**: System MUST prune redundant duplicate dependencies (`bcryptjs`, `jsonwebtoken`, `@next-auth/prisma-adapter`, `@libsql/client`, `@prisma/adapter-libsql`, `classnames`, `zarinpal-nodejs`) from `apps/web/package.json`.
- **FR-048**: System MUST consolidate route-group layouts under a single shared root `apps/web/src/app/layout.tsx` to enable seamless client transitions.
- **FR-049**: System MUST clean up orphaned root directories (`/src`, `/db`) and redundant lockfiles, updating Tailwind CSS scan paths.
- **FR-050**: System MUST use server-side NextAuth `signOut` in `/api/auth/logout`.

---

### Key Entities

- **Order & OrderItem**: Represents an e-commerce purchase transaction with status lifecycle (`PENDING`, `SUCCESS`, `FAILED`, `EXPIRED`), tracking user ID, authority, total price, discount amount, applied coupon, and line items.
- **Coupon & CouponUsage**: Promotional discount entity tracking code, discount percentage/fixed amount, maximum uses, current usage count, expiration date, and atomic redemption history.
- **Course & CourseLesson**: Core educational entities representing curriculum chapters, lessons, video durations, free preview flags, interactive quiz checkpoints, and associated media assets.
- **MediaAsset & DeviceSession**: Video and audio assets storing raw S3 keys, transcode job statuses, AES-128 encryption key identifiers, and active student playback session tokens.
- **LessonNote**: User-authored timestamped study notes linked to specific lessons and courses, synchronized across devices.
- **Certificate**: Verified credential issued upon course completion with unique certificate number, recipient name, issue date, and public verification hash.
- **PermissionMap**: System-wide role-based access control configuration mapping staff roles (`ADMIN`, `SUPER_ADMIN`, `WRITER`, `SUPER_WRITER`) to granular permission scopes.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of unauthenticated or unauthorized requests to `/api/orders/[id]` and `/api/v1/media/key` return HTTP 401 or 403 with zero PII or decryption key leakage.
- **SC-002**: Checkout billing discrepancies between displayed catalog prices and ZarinPal charges are reduced to 0%.
- **SC-003**: 100% of courses purchased individually or inside a bundle appear in the student dashboard and authorize video playback within 2 seconds of payment confirmation.
- **SC-004**: Zero coupon usage slots are lost due to abandoned or failed checkout attempts.
- **SC-005**: 100% of media video streaming requests with `Range` headers respond with HTTP 206 Partial Content, keeping Node.js process memory below 250MB under concurrent streaming load.
- **SC-006**: Client-side navigation between site sections (`/`, `/blog`, `/login`, `/dashboard`) executes as an SPA transition without triggering full browser reloads.
- **SC-007**: Core Web Vitals on course detail pages (`/courses/[id]`): Largest Contentful Paint (LCP) < 1.8 seconds on 4G networks; Cumulative Layout Shift (CLS) < 0.05.
- **SC-008**: 100% of public marketing pages leverage ISR with cache tag revalidation, reducing database queries per homepage visit from 7+ to 0 for cached hits.
- **SC-009**: TypeScript compilation passes cleanly (`ignoreBuildErrors: false`) with zero type errors across the entire `apps/web` package.
- **SC-010**: All interactive touch targets on mobile viewports meet or exceed 48×48px with compliant WCAG 2.2 AA color contrast ratios (>= 4.5:1).
- **SC-011**: Zero React SSR hydration mismatch errors reported in browser console during page loads.
- **SC-012**: Search engine crawlers index 100% of published courses, books, podcasts, and bundles via `sitemap.xml` with valid OpenGraph social metadata.

---

## Assumptions & Technical Constraints

1. **Service Boundaries**: All web client, SSR, and API route changes are confined to `apps/web`. Backend transactions requiring Prisma schema additions (such as `LessonNote`) must align with `server/core-api/prisma/schema.prisma`.
2. **RTL & Persian Typography**: Persian right-to-left layout (`dir="rtl"`, `lang="fa"`) and IRANSans typography are non-negotiable. Video seekbars and KaTeX mathematical formulas remain strictly LTR.
3. **Zero-Mock Policy**: Every user-facing view must implement all four UI states: Loading (shimmer skeleton), Empty, Error (with retry), and Offline.
4. **Security & RBAC**: Admin routes (`/admin/*`) and administrative API endpoints (`/api/admin/*`) must be guarded by `hasPerm(...)`.
5. **Telecom & Gateway Integrations**: SMS delivery utilizes Bale and Melipayamak providers; payment gateway standardizes on ZarinPal with IRR/IRT conversion normalization.
