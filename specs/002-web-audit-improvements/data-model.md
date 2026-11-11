# Phase 1 Data Model: Schema Changes & Entity Lifecycle Specifications

**Feature**: `002-web-audit-improvements`  
**Status**: Completed  
**Artifact**: `specs/002-web-audit-improvements/data-model.md`

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o{ Order : "places"
    User ||--o{ LessonNote : "authors"
    User ||--o{ DeviceSession : "registers"
    User ||--o{ Certificate : "earns"
    User ||--o{ Comment : "writes"

    Order ||--o{ OrderItem : "contains"
    Order }o--o| Coupon : "applies"

    OrderItem }o--|| Product : "references"
    Product ||--o| Course : "specializes"
    Product ||--o{ BundleItem : "packages"
    BundleItem }o--|| Course : "includes"

    Course ||--o{ CourseLesson : "structures"
    CourseLesson ||--o| MediaAsset : "delivers"
    CourseLesson ||--o{ LessonNote : "has"
    CourseLesson ||--o{ InteractiveCheckpoint : "embeds"

    MediaAsset ||--o{ KeyGrant : "encrypts"
    DeviceSession ||--o{ KeyGrant : "authorizes"
```

---

## 2. Entity Field Specifications

### 2.1 LessonNote (New Model for Synchronized Study Notes)
Represents persistent, student-authored timestamped study notes on a specific lesson, synchronized across all devices.

```prisma
model LessonNote {
  id           String       @id @default(uuid())
  userId       String
  courseId     String
  lessonId     String
  timestampSec Float
  content      String       @db.Text
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt

  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  lesson       CourseLesson @relation(fields: [lessonId], references: [id], onDelete: Cascade)

  @@index([userId, lessonId])
  @@index([courseId])
  @@map("lesson_notes")
}
```

- **Validation Rules**:
  - `content`: Non-empty string, maximum 10,000 characters.
  - `timestampSec`: Non-negative float within the bounds of `lesson.duration * 60`.
  - `userId`: Strictly matches authenticated user session (students cannot read/write other students' notes).

---

### 2.2 Order & OrderItem
Governs e-commerce transactions, promotional discounting, and enrollment fulfillment.

```prisma
model Order {
  id                 String        @id @default(uuid())
  userId             String
  authority          String?       @unique
  totalPrice         Int           // Original catalog price sum
  discountAmount     Int           @default(0)
  priceAfterDiscount Int           // Final amount billed to ZarinPal
  currency           String        @default("IRT") // "IRT" (Toman) or "IRR" (Rial)
  couponCode         String?
  status             OrderStatus   @default(PENDING)
  createdAt          DateTime      @default(now())
  updatedAt          DateTime      @updatedAt

  user               User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  items              OrderItem[]
  coupon             Coupon?       @relation(fields: [couponCode], references: [code])

  @@index([userId, status])
  @@index([authority])
  @@map("orders")
}

enum OrderStatus {
  PENDING
  SUCCESS
  FAILED
  EXPIRED
}
```

- **Validation & Pricing Rules**:
  - For digital products (`COURSE`, `BOOK`, `PODCAST`, `BUNDLE`), `OrderItem.quantity` is strictly capped at `1`.
  - If a course defines promotional discounts in `course.features.discountPrice` or `course.features.discountPercent`, `totalPrice` and `priceAfterDiscount` must compute from the discounted unit price rather than base catalog price.
  - An order cannot contain a course or bundle that the user already owns under an existing `SUCCESS` order.

---

### 2.3 Coupon & Atomic Usage Lifecycle
Manages promotional campaigns with atomic redemption concurrency guards.

```prisma
model Coupon {
  id              String    @id @default(uuid())
  code            String    @unique
  discountPercent Int?      // Percentage (1-100)
  discountAmount  Int?      // Fixed amount in Toman
  maxUses         Int?      // Null = unlimited
  uses            Int       @default(0)
  expiresAt       DateTime?
  isActive        Boolean   @default(true)
  createdAt       DateTime  @default(now())

  orders          Order[]

  @@map("coupons")
}
```

- **Lifecycle & State Machine**:
  1. `POST /api/orders` checks coupon eligibility (`isActive === true`, `now < expiresAt`, `uses < maxUses`). The usage counter is **NOT** incremented.
  2. If the order is paid successfully via ZarinPal callback (or is 100% free), `/api/payment/callback` atomically executes:
     ```ts
     await db.coupon.updateMany({
       where: {
         code: order.couponCode,
         OR: [{ maxUses: null }, { uses: { lt: coupon.maxUses } }]
       },
       data: { uses: { increment: 1 } }
     });
     ```
  3. If payment fails or the order expires, `coupon.uses` remains unchanged.

---

### 2.4 InteractiveCheckpoint (In-Lesson Concept Checks)
Embedded questions placed at specific video timestamps to reinforce the Jahat learning loop (`یادگیری → تمرین → تثبیت`).

```prisma
model InteractiveCheckpoint {
  id           String       @id @default(uuid())
  lessonId     String
  timestampSec Float
  title        String       // Brief checkpoint label (e.g. "خودسنجی مفهوم کسر")
  question     String       @db.Text // Markdown + KaTeX formula
  options      Json         // Array of strings (choices)
  correctIndex Int          // Zero-based index of correct answer
  explanation  String       @db.Text // Persian explanation shown post-answer
  isRequired   Boolean      @default(true) // Must answer before video continues

  lesson       CourseLesson @relation(fields: [lessonId], references: [id], onDelete: Cascade)

  @@index([lessonId, timestampSec])
  @@map("interactive_checkpoints")
}
```

---

### 2.5 Certificate & Verification
Publicly verifiable digital certificates issued upon course mastery.

```prisma
model Certificate {
  id               String   @id @default(uuid())
  userId           String
  courseId         String
  certificateNo    String   @unique // Format: "JHT-2026-XXXXX"
  verificationHash String   @unique // SHA-256 hash for QR code lookup
  recipientName    String   // Persian student name on issue date
  courseTitle      String   // Course title on issue date
  issueDate        DateTime @default(now())

  user             User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  course           Course   @relation(fields: [courseId], references: [id], onDelete: Cascade)

  @@index([certificateNo])
  @@index([verificationHash])
  @@map("certificates")
}
```

---

## 3. Order Status State Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> PENDING : Student initiates checkout (POST /api/orders)
    note right of PENDING
      - Discount calculated from course.features
      - Coupon validated but NOT incremented
      - Digital quantities locked to 1
    end note

    PENDING --> SUCCESS : ZarinPal Callback Verified
    note right of SUCCESS
      - Strict match: { id: orderId, authority }
      - Atomic coupon increment: uses + 1
      - Course & bundle enrollment granted
    end note

    PENDING --> FAILED : Payment declined or user cancelled
    note right of FAILED
      - Coupon usage remains unburned
      - Items remain in cart
    end note

    PENDING --> EXPIRED : 2 hours elapsed without payment
    note right of EXPIRED
      - Automated reconciliation cron job marks expired
      - Authority released
    end note

    SUCCESS --> [*]
    FAILED --> [*]
    EXPIRED --> [*]
```
