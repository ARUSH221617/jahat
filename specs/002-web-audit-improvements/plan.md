# Implementation Plan: Jahat Web Platform Hardening & Comprehensive Quality Overhaul

**Branch**: `002-web-audit-improvements` | **Date**: 2026-10-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-web-audit-improvements/spec.md` (based on `jahat_website_50_improvements.md`)

## Summary

This implementation plan delivers a comprehensive hardening and architectural overhaul of the Jahat web platform (`apps/web`), systematically addressing 50 audited issues across 7 core pillars:
1. **Security & Access Control**: Close IDOR on order lookup (`/api/orders/[id]`), sanitize raw HTML in `MDXRenderer`, validate `redirectUrl` against open redirects, enforce course enrollment on HLS AES-128 key and playlist delivery (`/api/v1/media/key` and `/api/v1/media/playlist`), enforce 2-step OTP before updating user mobile numbers, add Redis rate limiting to OTP/contact endpoints, whitelist MIME types in `/api/upload`, fail closed on cron secret verification, and guard media upload/encode routes with staff permissions.
2. **Payments & E-Commerce**: Honor course-level promotional discounts (`discountPrice`/`discountPercent`) in order generation, prevent duplicate course/bundle purchases, include bundle courses in syllabus/watch ownership checks, atomically increment coupon usages only upon verified payment callback, lock digital cart item quantities to 1, enforce strict `{ id, authority }` queries in payment callback with currency normalization, and implement a reconciliation job for abandoned pending orders.
3. **Student Learning & Video Delivery**: Clean up mock tech-news chapters in `VideoStage.tsx`, wire AES-128 encrypted HLS streams into `/watch/[videoId]`, persist student timestamped notes to PostgreSQL (`LessonNote`), parse WebVTT/SRT timing cues in transcript ingestion, throttle progress sync with `sendBeacon` on page unload, embed interactive math checkpoint questions, fix auto-advance duration units, and add PiP / keyboard navigation in `VideoPlayer.tsx`.
4. **Frontend UX, RTL & UI Stability**: Derive course catalog ratings from authentic database records, replace placeholder mock live classes with active student progress, remove duplicate cart badges overlapping the mobile notification bell, implement PDF certificate downloads, replace disruptive `window.location.reload()` with `router.refresh()`, unify login/register with WebOTP, convert course detail pages to Server Components with `next/image`, and eliminate hydration mismatches in confetti animations.
5. **Performance, Caching & Database**: Stream S3 media responses with HTTP 206 Partial Content byte ranges directly to the browser without buffering full files in RAM, replace blanket `force-dynamic` with ISR and cache tag revalidation, deduplicate client-side `/api/auth/session` and `/api/settings` calls via shared layout context, cache S3Client singleton and RBAC permission maps, optimize course ratings with `db.comment.aggregate`, and disable verbose query logging on Prisma in production.
6. **SEO, Metadata & Web Standards**: Update JSON-LD social links to official Iranian platforms, expand `sitemap.xml` to include books, podcasts, and bundles while fixing the dead `/certificate` route, remove conflicting static `public/robots.txt` in favor of dynamic `robots.ts`, export dynamic `generateMetadata()` on courses/products, and preload `IRANSansWeb(FaNum)` fonts via `next/font/local`.
7. **Architecture, Build & Code Quality**: Consolidate 6 separate route-group layouts into a single shared root `<html><body>` layout to enable instant SPA navigation, enable React Strict Mode and strict TypeScript build checks, prune duplicate dependencies (`bcryptjs`, `jsonwebtoken`, `@next-auth/prisma-adapter`, etc.), clean up orphaned root directories (`/src`, `/db`), and fix the server-side logout route.

## Technical Context

**Language/Version**: TypeScript 5.x (Node 22 / React 19 / Next.js 16)

**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui, Prisma ORM 6, NextAuth v5 / Auth.js, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `pdf-lib`, `sanitize-html`, `ioredis`

**Storage**: PostgreSQL 16 (with `pgvector` extension), Redis 7 (rate limiting & session caching), S3 / MinIO (media storage)

**Testing**: Jest (unit/integration), Playwright (E2E browser tests), TypeScript compiler checks (`pnpm --filter @jahat/web check`)

**Target Platform**: Web (Next.js SSR/RTL on Linux Docker and Vercel)

**Project Type**: Monorepo full-stack platform (`apps/web`, `server/core-api`, `packages/api-contracts`, `packages/shared-types`)

**Performance Goals**: <200ms p95 API response, Node.js memory <250MB during video streaming, LCP <1.8s on 4G, zero full-page reloads across route groups

**Constraints**: Persian RTL (`dir="rtl"`, `lang="fa"`), IRANSans typography, LTR seekbar and math formula isolation, Zero-Mock 4-state UI policy, explicit permission enforcement (`hasPerm`)

**Scale/Scope**: Middle school (7th–9th grade) math students, instructors, and system administrators

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Gate 1 (Modular Boundaries)**: All web frontend, SSR, layout, and Next.js route handler modifications remain within `apps/web`. New database entities (`LessonNote`) are defined in Prisma schema and accessed through typed services/routes.
- [x] **Gate 2 (Shared Contracts & Zero-Mock)**: New and updated endpoints conform to typed contracts. UI components implement complete 4-state handling (Loading shimmer, Empty, Error retry, and Offline).
- [x] **Gate 3 (RTL & Persian-First)**: Layout natively enforces Persian RTL using CSS logical properties (`ms-*`, `pe-*`, `start-*`, `end-*`). Video player seekbars, audio controls, and KaTeX mathematical formulas remain strictly LTR.
- [x] **Gate 4 (Security & RBAC)**: Administrative routes verified via `hasPerm(...)`. S3 storage operations strictly enforce user-scoped prefixes (`${userId}/*`). Decryption keys and encrypted playlists require course purchase verification. Redis client instances attach explicit `.on("error", ...)` socket handlers.
- [x] **Gate 5 (YAGNI & Simplicity)**: Eliminates duplicate dependencies (`bcryptjs`, `jsonwebtoken`, `@next-auth/prisma-adapter`, `classnames`, `zarinpal-nodejs`), reuses standard platform capabilities (`next/font/local`, `navigator.sendBeacon`, WebOTP), and simplifies layout hierarchy.

## Project Structure

### Documentation (this feature)

```text
specs/002-web-audit-improvements/
├── plan.md              # Master technical implementation plan
├── research.md          # Phase 0 technology & architecture research
├── data-model.md        # Phase 1 entity schema & lifecycle specifications
├── quickstart.md        # Phase 1 verification & execution walkthrough
├── contracts/           # Phase 1 API contracts & endpoint specifications
│   └── api-endpoints.md
└── checklists/          # Requirements & quality validation checklists
    └── requirements.md
```

### Source Code Targets (`apps/web/src`)

```text
apps/web/
├── package.json                          # Prune duplicate packages, clean scripts
├── next.config.ts                        # Enable reactStrictMode, disable ignoreBuildErrors
├── tailwind.config.ts                    # Scan ./src/**/*.{ts,tsx,mdx}
├── public/                               # Remove static robots.txt, ensure fonts/images
└── src/
    ├── app/
    │   ├── layout.tsx                    # NEW: Single unified root <html><body> layout
    │   ├── robots.ts                     # Dynamic robots handler (remove static public/robots.txt)
    │   ├── sitemap.ts                    # Expand to books/podcasts/bundles, drop 404 /certificate
    │   ├── (default)/
    │   │   ├── layout.tsx                # Refactor to nested shell (strip <html><body>)
    │   │   ├── courses/page.tsx          # Real ratings/enrollment counts, ISR
    │   │   ├── courses/[id]/page.tsx     # Convert to Server Component + generateMetadata
    │   │   ├── watch/[videoId]/          # Wire encrypted HLS playlist, bundle checks
    │   │   └── cart/                     # Lock digital qty to 1, deterministic confetti
    │   ├── (auth)/
    │   │   ├── login/page.tsx            # Unified login/register + WebOTP + safe redirect
    │   │   └── register/page.tsx         # Route to unified flow
    │   ├── (dashboard)/
    │   │   ├── dashboard/layout.tsx      # Include bundles in course count
    │   │   ├── dashboard/page.tsx        # Replace mock live classes with real progress
    │   │   ├── dashboard/settings/       # 2-step OTP mobile update, router.refresh()
    │   │   └── dashboard/certificates/   # Working PDF download, public verify page
    │   ├── (learn)/
    │   │   └── dashboard/learn/[slug]/   # VideoStage real chapters, interactive quiz, notes
    │   └── api/
    │       ├── auth/
    │       │   ├── send-otp/route.ts     # Redis rate limiting
    │       │   └── logout/route.ts       # Server-side NextAuth signOut
    │       ├── orders/
    │       │   ├── route.ts              # Discounts, no re-purchase, atomic coupons
    │       │   └── [id]/route.ts         # Fix unauthenticated IDOR leak
    │       ├── payment/callback/route.ts # Strict authority/orderId, atomic coupon, currency norm
    │       ├── media/
    │       │   └── [...key]/route.ts     # HTTP 206 Partial Content Range streaming
    │       ├── upload/route.ts           # MIME whitelisting, size limits
    │       ├── user/
    │       │   ├── profile/route.ts      # 2-step OTP for mobile update
    │       │   ├── notes/route.ts        # NEW: CRUD for student lesson notes
    │       │   └── progress/route.ts     # Throttled progress sync
    │       ├── cron/                     # Unconditional CRON_SECRET check, payment reconcile
    │       └── v1/media/
    │           ├── key/route.ts          # Course purchase check on AES-128 keys
    │           ├── playlist/route.ts     # Course purchase check on HLS playlist
    │           ├── upload-url/route.ts   # Require staff permissions
    │           └── encode/route.ts       # Require staff permissions
    └── components/
        ├── mdx/MDXRenderer.tsx           # Sanitize raw HTML with sanitize-html
        ├── navigation.tsx                # Remove duplicate cart badge from bell, context session
        ├── ui/video-player.tsx           # PiP, hotkeys, LTR seekbar
        └── learn/
            ├── VideoStage.tsx            # Real chapters, interactive checkpoint overlays
            ├── WorkstationTabs.tsx       # Database-backed student notes
            └── AutoAdvanceOverlay.tsx    # Duration formatting fix (minutes)
```

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| *None* | N/A | Strictly conforms to existing project boundaries and cleans up redundant dependencies |
