# Implementation Plan: Enterprise Backup & DR System with Custom Advanced Check Console

**Branch**: `003-backup-and-dr-system` | **Date**: 2026-11-12 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/003-backup-and-dr-system/spec.md`

---

## Summary

Implement an enterprise-grade backup, disaster recovery, and admin management suite for the Jahat platform:
1. **Database & Storage Core**: PostgreSQL 16 + pgvector sidecar (`pgBackRest`), continuous WAL streaming to S3, S3 bucket lifecycle/versioning, and WORM compliance locking for student exams.
2. **Custom Advanced Check Engine**: Granular selective table extraction, vector index skipping, pre-flight disk and S3 credential verification, and scoped media replication.
3. **Admin Experiments & Chaos Studio**: Non-destructive synthetic restore drills, automated RTO measurement, sanity assertion test harness, and certificate reporting.
4. **Samsung One UI Admin Console**: Interactive dashboard at `/admin/settings/backups` with live RPO/RTO telemetry, PITR time-travel slider, Custom Advanced Check drawer, and Dual-Admin Safety Shield.

---

## Technical Context

**Language/Version**: TypeScript 5.x (Node 22 / Fastify 5 / React 19 / Next.js 16)  
**Primary Dependencies**: Fastify 5, Prisma ORM 6, BullMQ, Tailwind CSS v4, Lucide React, Radix UI  
**Storage**: PostgreSQL 16 (pgvector), Redis 7 (BullMQ), S3 / MinIO (raw MP4s, HLS AES-128 chunks, immutable WORM vault)  
**Testing**: Playwright e2e, Jest integration, Dockerized ephemeral test runners  
**Target Platform**: Web (Next.js SSR/RTL), Server (Docker / Linux)  
**Constraints**: Persian RTL layout, Samsung One UI 6.x squircles, Zero-Mock 4-state UI, strict RBAC guardrails  

---

## Constitution Check

*GATE: Must pass before subagent execution.*

- [x] **Gate 1 (Modular Boundaries)**: Backup logic and system commands execute strictly in backend services (`server/core-api` or dedicated backup worker). No direct filesystem/exec access from `apps/web`.
- [x] **Gate 2 (Shared Contracts & Zero-Mock)**: Endpoints declared in `packages/api-contracts` and types in `packages/shared-types`. Frontend views implement Shimmer Loading, Empty, Error with retry, and Offline states.
- [x] **Gate 3 (RTL & Persian-First)**: RTL layout, IRANSans typography. LSN codes, timestamps, and terminal output remain strictly LTR.
- [x] **Gate 4 (Security & RBAC)**: Routes registered in `apps/web/src/proxy.ts` and `apps/web/src/lib/permissions.ts` with `backups.*` permissions. Destructive restore requires 2FA and dual-admin authorization.
- [x] **Gate 5 (YAGNI & Simplicity)**: Standard pgBackRest CLI and native S3 SDK primitives without heavy third-party proprietary backup daemons.

---

## Architectural Breakdown & Project Structure

```
jahat/
├── apps/web/src/
│   ├── app/(admin)/admin/settings/backups/
│   │   ├── page.tsx                             # Main Backup & DR Cockpit (One UI)
│   │   ├── BackupsDashboardClient.tsx           # Client Component (Telemetry, Tables, Status)
│   │   ├── components/
│   │   │   ├── TelemetryHeroBanner.tsx          # Real-time RPO/RTO, 3-2-1-1-0 Radar
│   │   │   ├── CustomAdvancedCheckDrawer.tsx    # Selective Table & Media Filter Drawer
│   │   │   ├── TimeTravelSlider.tsx             # Continuous PITR Timeline Scrubber
│   │   │   ├── ChaosDrillStudio.tsx             # Sandbox restore drills & experiments
│   │   │   ├── BackupTableList.tsx              # Snapshot inventory with Zstandard ratios
│   │   │   └── SafetyShieldModal.tsx            # Dual-Admin OTP 2FA confirmation gate
│   ├── lib/permissions.ts                       # Add "backups.view", "backups.create", etc.
│   └── proxy.ts                                 # Protect /admin/settings/backups routes
├── server/core-api/src/
│   ├── modules/backups/
│   │   ├── backups.controller.ts                # Fastify REST handlers
│   │   ├── backups.service.ts                   # pgBackRest integration & table filters
│   │   ├── backups.dto.ts                       # TypeBox / Zod schemas
│   │   ├── backups.routes.ts                    # Route definitions & permission hooks
│   │   └── dr-drill.runner.ts                   # Ephemeral container test orchestrator
├── packages/
│   ├── api-contracts/src/contracts/backups.ts   # Client SDK methods
│   └── shared-types/src/backups.ts              # BackupJob, TableCategory, DRDrillResult
├── scripts/
│   ├── pgbackrest-entrypoint.sh                 # Sidecar bootstrap script
│   └── dr-verify.ts                             # Automated synthetic daily restore script
└── docker-compose.yml                           # Add pgbackrest sidecar and WAL configs
```

---

## Phased Implementation Roadmap

### Phase 1: Shared Types & Contracts
- Define TypeScript models for `BackupJob`, `BackupScope`, `TableCategory`, `CustomCheckOptions`, `PITRTarget`, `DRDrillResult`.
- Register DTOs in `packages/shared-types` and client methods in `packages/api-contracts`.

### Phase 2: Core API Backend & Custom Advanced Check Service
- Create `server/core-api/src/modules/backups/` module.
- Implement table grouping logic:
  - Introspect Prisma models into categories (`Core Identity`, `Academics`, `Exams`, `Finance`, `AI Vectors`, `Media Metadata`).
  - Selective dump support: Build command with `--include-table` / `--exclude-table`.
- Implement `POST /api/v1/admin/backups/custom-check`:
  - Run pre-flight checks (disk space, S3 write test, WAL queue size).
  - Execute selective backup job and return SSE progress stream.
- Implement `POST /api/v1/admin/backups/dr-drill` to execute ephemeral sandbox tests.

### Phase 3: Samsung One UI Admin Backup Console
- Create `/admin/settings/backups/page.tsx` and client components in `apps/web`.
- Implement **TelemetryHeroBanner**: RPO/RTO live meters, 3-2-1-1-0 compliance indicators.
- Implement **CustomAdvancedCheckDrawer**:
  - Accordion / collapsible drawer triggered by "Custom Advanced Check" button.
  - Category-based checkbox tree for selecting database tables.
  - Toggle for excluding pgvector indexes (`Document` table vectors).
  - Scope selection for media paths (raw MP4s vs HLS chunks vs exam sheets).
  - Real-time pre-flight diagnostic feedback.
- Implement **ChaosDrillStudio**: One-click synthetic sandbox restore drill launcher with live log terminal.
- Implement **TimeTravelSlider**: Interactive PITR timeline with academic milestone markers.
- Implement **SafetyShieldModal**: OTP confirmation + confirmation phrase input.
- Register permissions in `apps/web/src/lib/permissions.ts` and route rules in `apps/web/src/proxy.ts`.

### Phase 4: Integration, Docker Configuration & Verification
- Update `docker-compose.yml` with WAL archiving flags and `pgbackrest` sidecar service.
- Verify end-to-end flow with simulated backups and drills.
