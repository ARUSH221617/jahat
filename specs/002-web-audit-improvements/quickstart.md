# Phase 1 Quickstart & Validation Guide: Web Platform Hardening

**Feature**: `002-web-audit-improvements`  
**Status**: Completed  
**Artifact**: `specs/002-web-audit-improvements/quickstart.md`

This guide details the procedure to verify and validate the 50 web platform hardening improvements across security, payments, media streaming, UX, database optimization, and build quality.

---

## 1. Prerequisites & Environment Setup

Verify the workspace environment:
```bash
# Verify Node and pnpm versions
node -v   # v22.x+
pnpm -v   # v10.x+

# Start PostgreSQL and Redis containers
docker compose up -d jahat-postgres jahat-redis
```

Install and build dependencies:
```bash
# Install workspace dependencies
pnpm install

# Run database migrations for new models (LessonNote, etc.)
pnpm --filter @jahat/core-api prisma migrate dev --name add_lesson_notes
```

---

## 2. Validation Scenarios

### 2.1 Scenario 1: IDOR Vulnerability Verification on Order Lookup
Verify that unauthenticated callers cannot read order details and buyer PII:
```bash
# 1. Attempt unauthenticated lookup with known order ID
curl -i http://localhost:3000/api/orders/test-order-id
```
- **Expected Outcome**: HTTP `401 Unauthorized` with `{ "error": "احراز هویت الزامی است" }`.
- **Failure Condition**: HTTP `200 OK` returning buyer name, mobile number, or address.

---

### 2.2 Scenario 2: Promotional Course Discounts & Digital Quantity Locking
Verify that catalog promotional prices are honored at checkout and digital cart items are locked to 1:
```bash
# 1. Inspect course with discountPrice/discountPercent
# 2. Add to cart via UI or POST /api/orders
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=<TOKEN>" \
  -d '{"items": [{"productId": "course_discounted_id", "quantity": 3}]}'
```
- **Expected Outcome**:
  - The order is created with `quantity: 1` (clamped).
  - `totalPrice` and `priceAfterDiscount` reflect the promotional discount rather than full base price.
  - Repeating the call for an already purchased course returns HTTP `400 Bad Request` ("این دوره قبلاً خریداری شده است").

---

### 2.3 Scenario 3: HLS AES-128 Decryption Key Access Control
Verify that non-enrolled students cannot obtain decryption keys:
```bash
# 1. Call key endpoint as unauthenticated visitor
curl -i http://localhost:3000/api/v1/media/key?assetId=asset_123&lessonId=paid_lesson_456

# 2. Call key endpoint as authenticated student who has NOT bought the course
curl -i http://localhost:3000/api/v1/media/key?assetId=asset_123&lessonId=paid_lesson_456 \
  -H "Cookie: next-auth.session-token=<NON_BUYER_TOKEN>"
```
- **Expected Outcome**:
  - Request 1 returns HTTP `401 Unauthorized`.
  - Request 2 returns HTTP `403 Forbidden`.
  - Only students with a verified `SUCCESS` order (or lessons with `isFreePreview: true`) receive the binary 16-byte key.

---

### 2.4 Scenario 4: S3 HTTP 206 Partial Content Byte-Range Streaming
Verify that video and media proxy streams partial content without memory buffering:
```bash
# Request first 1MB of video file
curl -i -H "Range: bytes=0-1048575" \
  http://localhost:3000/api/media/courses/math9/lesson1.mp4
```
- **Expected Outcome**:
  - HTTP `206 Partial Content` status.
  - Header `Content-Range: bytes 0-1048575/<total_size>`.
  - Header `Accept-Ranges: bytes`.
  - Node.js resident memory (RSS) remains steady (<250MB) without memory spikes.

---

### 2.5 Scenario 5: Database-Backed Student Study Notes
Verify that student notes persist across browser sessions:
```bash
# 1. Create a timestamped note
curl -X POST http://localhost:3000/api/user/notes \
  -H "Content-Type: application/json" \
  -H "Cookie: next-auth.session-token=<STUDENT_TOKEN>" \
  -d '{
    "courseId": "crs_math9",
    "lessonId": "les_math9_1",
    "timestampSec": 85.5,
    "content": "فرمول اتحاد مزدوج: (a-b)(a+b) = a^2 - b^2"
  }'

# 2. Fetch notes for this lesson
curl http://localhost:3000/api/user/notes?lessonId=les_math9_1 \
  -H "Cookie: next-auth.session-token=<STUDENT_TOKEN>"
```
- **Expected Outcome**:
  - POST returns HTTP `201 Created` with new note ID.
  - GET returns array containing the saved note with accurate timestamp and content.

---

### 2.6 Scenario 6: Rate Limiting & Safe Relative Redirects
Verify Redis rate limiting on OTP endpoints and open redirect protection:
```bash
# 1. Fire rapid OTP requests to trigger rate limiter
for i in {1..5}; do
  curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/auth/send-otp \
    -H "Content-Type: application/json" \
    -d '{"mobile": "09129999999"}'
done
```
- **Expected Outcome**:
  - Initial requests return `200 OK`.
  - Request 4+ returns HTTP `429 Too Many Requests`.
- **Redirect Test**: Visit `/login?redirectUrl=https://evil.com` and `/login?redirectUrl=//evil.com`. Verify that post-login redirection targets `/dashboard` and never external hosts.

---

### 2.7 Scenario 7: Next.js Single Root Layout & Strict Build Gate
Verify that cross-group navigation does not cause full browser reloads and TypeScript compiles cleanly:
```bash
# 1. Verify TypeScript strict build without ignored errors
pnpm --filter @jahat/web check

# 2. Run Playwright E2E navigation suite
pnpm exec playwright test tests/e2e/navigation.spec.ts
```
- **Expected Outcome**:
  - `turbo run check` passes with 0 type errors (`typescript.ignoreBuildErrors: false`).
  - Playwright verifies that navigating from `/` (`(default)`) to `/blog` (`(blog)`) or `/dashboard` does not destroy DOM root or trigger page unloads.
