# Feature Specification: Enterprise Backup, DR System & Admin Custom Advanced Console

**Feature Branch**: `003-backup-and-dr-system`  
**Created**: 2026-11-12  
**Status**: Ready for Review  
**Input**: User request: "Backup architecture, implementation plan in .md, admin experiments/UI, and Custom Advanced Check with table selection"

---

## User Scenarios & Acceptance Testing *(mandatory)*

### User Story 1 - Real-Time Backup Health, Telemetry & SLA Radar (Priority: P1)

An administrator visits the `/admin/settings/backups` dashboard to monitor the platform's continuous data protection status, verifying that the RPO is within acceptable bounds (< 60 seconds), WAL archiving is active, and storage targets are healthy.

**Why this priority**: Without continuous health monitoring, silent backup failures can go unnoticed for weeks, leading to total data loss in a catastrophe.

**Independent Test**: Navigate to `/admin/settings/backups` as an admin, observe the live RPO counter, check the status badges for Primary DB, Standby Replica, S3 Off-Site, and Immutable WORM.

**Acceptance Scenarios**:
1. **Given** an authenticated admin with `backups.view` permission, **When** they load the backup console, **Then** the live telemetry hero banner displays current RPO (in seconds/minutes), projected RTO, and active storage volume counts.
2. **Given** WAL archiving is functioning normally, **When** the page renders, **Then** a green health badge (`#00c9a7`) indicates active streaming to S3.
3. **Given** an alert condition (e.g. WAL lag > 15 minutes or S3 credentials expired), **When** the admin views the page, **Then** a prominent amber/rose alert banner highlights the degraded state with corrective actions.

---

### User Story 2 - Custom Advanced Check & Granular Table/Media Selection (Priority: P1)

An administrator needs to run a targeted backup or pre-flight consistency check before a major schema migration or maintenance window. They trigger the **"Custom Advanced Check"**, which dynamically expands advanced configuration panels allowing granular selection of database tables, pgvector index handling, and media subpaths.

**Why this priority**: Large learning platforms cannot always afford to back up hundreds of gigabytes of raw video chunks or heavy vector indexes during a targeted maintenance window. Selective table backups allow fast, cost-efficient, surgical snapshots.

**Independent Test**: Click "Custom Advanced Check" button in the admin interface, verify that the advanced customization panel expands, select specific tables (e.g. `User`, `Course`, `Exam`), uncheck `Document` (pgvector), choose media path filters, and trigger the check/backup. Verify in logs and API response that only the selected tables were processed.

**Acceptance Scenarios**:
1. **Given** the admin backup dashboard, **When** the admin toggles/clicks "Custom Advanced Check" (بررسی پیشرفته و سفارشی), **Then** an animated One UI squircle panel (`rounded-[28px]`) expands showing deep configuration options.
2. **Given** the expanded customization panel, **When** the admin views the "Database Tables" section, **Then** all Prisma schema tables are presented in categorized groups:
   - **Identity & Auth**: `User`, `Device`, `Session`, `PushSubscription`
   - **Curriculum & Progress**: `Course`, `Chapter`, `Lesson`, `Roadmap`, `RoadmapNode`, `LessonProgress`
   - **Exams & Submissions**: `Exam`, `Question`, `Submission`, `UserInVideoAnswer`
   - **Finance & Orders**: `Order`, `OrderItem`, `Transaction`, `Coupon`
   - **AI & Vectors**: `Document` (pgvector embeddings), `Chat`, `Message`
   - **Media Assets**: `VideoAsset`, `MediaAction`, `VideoComment`
   - **Auditing & Logs**: `AuditLog`, `Suggestion`, `Notification`
3. **Given** the table selection list, **When** the admin selects "Select Category: Core Academics", **Then** identity, courses, and exams are automatically checked while vector embeddings and logs are unchecked.
4. **Given** the vector options, **When** the admin toggles "Exclude HNSW Vector Indexes", **Then** the backup will export only text/metadata without rebuilding heavy vector indexes.
5. **Given** media path scopes, **When** the admin selects "Exclude HLS segments (`hls/`)", **Then** the backup operation skips derived video chunks and only targets master metadata and student answer sheets.
6. **Given** custom parameters selected, **When** the admin clicks "Run Custom Check & Backup", **Then** pre-flight assertions run (free disk space check, WAL backlog verification, S3 permission test) and a real-time progress modal displays the execution status.

---

### User Story 3 - Admin Experiments & The Chaos Simulation Studio (Priority: P1)

An administrator tests disaster preparedness by launching a non-destructive **"Admin Experiment" (DR Drill)** from the Chaos Studio. The system provisions an ephemeral container, restores the backup, runs automated sanity checks, and records the exact RTO achieved.

**Why this priority**: Guarantees that backups are actually restorable and verifies team readiness without endangering production uptime.

**Independent Test**: Navigate to the "Chaos & DR Experiments" tab, select "Synthetic Sandbox Restore", click "Launch Drill", watch real-time SSE progress, and verify that a DR Health Certificate is generated with pass/fail metrics.

**Acceptance Scenarios**:
1. **Given** an admin with `backups.drill` permission, **When** they launch a "Synthetic Sandbox Restore", **Then** an isolated PostgreSQL 16 container starts on a private network and executes a PITR restore.
2. **Given** the restore completes in the sandbox, **When** sanity assertions execute, **Then** the system asserts:
   - `SELECT COUNT(*) FROM "User" > 0`
   - `SELECT COUNT(*) FROM "Course" > 0`
   - `SELECT COUNT(*) FROM "Exam" > 0`
   - pgvector cosine distance query runs cleanly without index corruption
3. **Given** all assertions pass, **When** the drill finishes, **Then** the sandbox container is destroyed, RTO is logged in the telemetry history, and a signed verification report is stored.

---

### User Story 4 - Point-in-Time Recovery (PITR) with Two-Man Safety Shield (Priority: P2)

In an emergency (e.g. data corruption or catastrophic failure), an admin accesses the **Time-Travel Recovery Slider**, selects an exact target second, and initiates recovery behind strict two-factor safety gates.

**Why this priority**: Restoring data must be fast in an emergency, but protected against catastrophic accidental overwrites.

**Acceptance Scenarios**:
1. **Given** the PITR slider, **When** the admin drags the scrubber across the timeline, **Then** markers show course updates and exam sessions.
2. **Given** a target timestamp selected, **When** the admin clicks "Initiate Restore", **Then** the default option is **"Restore to New Staging Environment"** (safe dry-run).
3. **Given** an admin selecting "Live Production Rollback", **When** they proceed, **Then** the UI requires:
   - Confirmation phrase matching: `CONFIRM-RESTORE-POINT-IN-TIME`
   - Second admin approval code (Dual-Admin / Two-Person Rule)
   - Mobile OTP verification code.

---

## Non-Functional Requirements & Guardrails

1. **Zero-Mock UI Policy**: All views must implement Loading Shimmer, Empty, Error with retry, and Offline indicators.
2. **Design Language**: Strict adherence to Samsung One UI 6.x (`rounded-[32px]`, `#0381fe`, `#00c9a7`, `#ff647c`, IranSansWeb FaNum).
3. **RTL/LTR Rules**: Persian labels and descriptions in RTL; timestamps, LSNs, terminal logs, and KaTeX remain LTR.
4. **Security & RBAC**: All administrative routes protected in `apps/web/src/proxy.ts` with `hasPerm("backups.*")`.
