# Phase 1 Interface Contracts: Jahat Web Hardening Endpoints

**Feature**: `002-web-audit-improvements`  
**Status**: Completed  
**Artifact**: `specs/002-web-audit-improvements/contracts/api-endpoints.md`

All routes run within the Next.js App Router under `apps/web/src/app/api/`.

---

## 1. Orders & E-Commerce Endpoints

### 1.1 Secure Order Details Lookup (IDOR Protected)
- **Endpoint**: `GET /api/orders/:id`
- **Auth**: Required (Session Cookie)
- **Authorization**: Must be the order buyer (`order.userId === session.user.id`) or an authorized administrator (`hasPerm("orders.read")`).
- **Response (200 OK)**:
  ```json
  {
    "id": "ord_8f7b2c",
    "status": "SUCCESS",
    "totalPrice": 1200000,
    "discountAmount": 300000,
    "priceAfterDiscount": 900000,
    "currency": "IRT",
    "items": [
      {
        "id": "item_1",
        "productTitle": "ریاضی نهم - دوره جامع تیزهوشان",
        "price": 900000,
        "quantity": 1
      }
    ]
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: No active session (`{ "error": "احراز هویت الزامی است" }`).
  - `403 Forbidden`: Authenticated user is not the owner (`{ "error": "دسترسی غیرمجاز به این سفارش" }`).
  - `404 Not Found`: Order ID does not exist.

---

### 1.2 Checkout Order Creation
- **Endpoint**: `POST /api/orders`
- **Auth**: Required
- **Request Body**:
  ```json
  {
    "items": [
      { "productId": "prod_math9", "quantity": 1 }
    ],
    "couponCode": "BAHAR1405"
  }
  ```
- **Behavior & Validation**:
  - Rejects with `400 Bad Request` if user already owns any digital product in `items` under a `SUCCESS` order.
  - Automatically clamps digital product quantities to `1`.
  - Calculates prices using `course.features.discountPrice` / `discountPercent` when present.
  - Validates coupon without incrementing `coupon.uses`.
- **Response (201 Created)**:
  ```json
  {
    "orderId": "ord_8f7b2c",
    "paymentUrl": "https://payment.zarinpal.com/pg/StartPay/00000000000000000000000000000000",
    "totalPrice": 900000,
    "currency": "IRT"
  }
  ```

---

### 1.3 Payment Callback & Atomic Verification
- **Endpoint**: `GET /api/payment/callback?Authority=...&Status=OK&orderId=...`
- **Auth**: Public callback (verified cryptographically with ZarinPal)
- **Behavior**:
  - Queries strictly by `{ id: orderId, authority: Authority }`.
  - Normalizes amounts to Tomans (`amountInToman = currency === "IRR" ? amount / 10 : amount`).
  - Upon successful verification, atomically transitions order to `SUCCESS` and increments `coupon.uses` via conditional update.
- **Redirect**:
  - Success: `302 /cart/complete?orderId=ord_8f7b2c`
  - Failure: `302 /cart/error?reason=PAYMENT_DECLINED`

---

## 2. Media Streaming & Cryptographic Key Delivery

### 2.1 AES-128 Decryption Key Delivery
- **Endpoint**: `GET /api/v1/media/key?assetId=...&lessonId=...`
- **Auth**: Required (Session Cookie + Active Device Token)
- **Authorization**: User must own a `SUCCESS` order for the course containing `lessonId` (including nested bundle items) OR `lesson.isFreePreview === true`.
- **Response (200 OK)**:
  - `Content-Type: application/octet-stream`
  - Body: Raw 16-byte binary decryption key.
- **Error Responses**:
  - `401 Unauthorized`: Not logged in.
  - `403 Forbidden`: User does not own the course and lesson is not free preview.

---

### 2.2 S3 Media Byte-Range Streaming
- **Endpoint**: `GET /api/media/:key*`
- **Headers**: Supports standard `Range: bytes=START-END`
- **Behavior**:
  - If requested file ends in `.m3u8`: Reads manifest, rewrites URI paths to signed route, returns `200 OK`.
  - All other files (videos, MP3s, PDFs, images): Forwards `Range` header to S3 via `GetObjectCommand`, streams `s3Response.Body.transformToWebStream()` directly to browser with HTTP `206 Partial Content`.
- **Response (206 Partial Content)**:
  - `Content-Range: bytes 0-1048575/52428800`
  - `Accept-Ranges: bytes`
  - `Content-Length: 1048576`
  - `Content-Type: video/mp4`

---

### 2.3 Administrative Media Upload & Transcode Triggers
- **Endpoints**:
  - `POST /api/v1/media/upload-url`
  - `POST /api/v1/media/encode`
- **Auth**: Required with explicit staff permission (`media.access` or `courses.access`).
- **Error Responses**:
  - `403 Forbidden`: User has `USER` role or lacks required administrative scope.

---

## 3. Student Notes & Learning Workstation API

### 3.1 Fetch Student Lesson Notes
- **Endpoint**: `GET /api/user/notes?lessonId=:lessonId`
- **Auth**: Required
- **Response (200 OK)**:
  ```json
  {
    "notes": [
      {
        "id": "note_1",
        "lessonId": "les_math9_alg",
        "timestampSec": 142.5,
        "content": "نکته مهم: اتحاد مربع دوجمله‌ای همیشه سه جمله تولید می‌کند.",
        "createdAt": "2026-10-19T10:15:00Z"
      }
    ]
  }
  ```

---

### 3.2 Create or Update Timestamped Note
- **Endpoint**: `POST /api/user/notes`
- **Auth**: Required
- **Request Body**:
  ```json
  {
    "courseId": "crs_math9",
    "lessonId": "les_math9_alg",
    "timestampSec": 142.5,
    "content": "نکته مهم: اتحاد مربع دوجمله‌ای همیشه سه جمله تولید می‌کند."
  }
  ```
- **Response (201 Created)**:
  ```json
  {
    "id": "note_1",
    "success": true
  }
  ```

---

### 3.3 Delete Timestamped Note
- **Endpoint**: `DELETE /api/user/notes/:id`
- **Auth**: Required (User must own note)
- **Response (200 OK)**: `{ "success": true }`

---

## 4. Authentication, Profile & Rate Limiting

### 4.1 Send OTP SMS (Rate Limited)
- **Endpoint**: `POST /api/auth/send-otp`
- **Rate Limit**: Max 3 requests per 5 minutes per (IP, Phone number).
- **Request Body**:
  ```json
  { "mobile": "09123456789" }
  ```
- **Response (200 OK)**:
  ```json
  { "success": true, "isNewUser": false, "expiresIn": 120 }
  ```
- **Response (429 Too Many Requests)**:
  ```json
  { "error": "تعداد درخواست‌های بیش از حد مجاز. لطفاً پس از ۵ دقیقه مجدداً تلاش کنید." }
  ```

---

### 4.2 Two-Step Phone Number Update in Profile Settings
- **Endpoint**: `PUT /api/user/profile`
- **Auth**: Required
- **Request Body**:
  ```json
  {
    "firstName": "رضا",
    "lastName": "حسینی",
    "newMobile": "09987654321",
    "otpCode": "654321"
  }
  ```
- **Behavior**:
  - If `newMobile` is provided, `otpCode` is mandatory.
  - Verifies OTP against `AuthService.verifyOtp(newMobile, otpCode)` before updating `db.user.mobile`.
- **Response (200 OK)**:
  ```json
  { "success": true, "message": "پروفایل با موفقیت بروزرسانی شد" }
  ```

---

## 5. Cron & Background Reconciliation

### 5.1 Reconcile Payments & Expire Abandoned Orders
- **Endpoint**: `GET /api/cron/reconcile-payments`
- **Auth**: Header `Authorization: Bearer ${CRON_SECRET}` (Mandatory)
- **Behavior**:
  - Connects to ZarinPal `getAllUnverifiedRequests()`.
  - Matches unverified payments against `PENDING` orders and transitions confirmed payments to `SUCCESS`.
  - Automatically transitions `PENDING` orders older than 2 hours to `EXPIRED`.
- **Response (200 OK)**:
  ```json
  {
    "reconciledCount": 2,
    "expiredCount": 7,
    "timestamp": "2026-10-19T12:00:00Z"
  }
  ```
