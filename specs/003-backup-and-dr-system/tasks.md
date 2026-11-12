# Implementation Tasks: Enterprise Backup & DR System (`tasks.md`)

**Branch**: `003-backup-and-dr-system` | **Spec**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

---

## Task Dependencies & Subagent Grouping

```mermaid
flowchart TD
    T001["T001: Shared Types & DTOs (packages/shared-types)"] --> T002["T002: API Contracts & SDK (packages/api-contracts)"]
    T001 --> T003["T003: Core API Service & Module Setup (server/core-api)"]
    T002 --> T004["T004: Permissions & Proxy Guardrails (apps/web)"]
    
    T003 --> T005["T005: Custom Advanced Check Engine & Table Categorizer"]
    T003 --> T006["T006: DR Drill Ephemeral Test Runner"]
    T003 --> T007["T007: PITR Recovery & Safety Validation Controller"]
    
    T004 --> T008["T008: Admin Backup Page & Layout (apps/web)"]
    T005 --> T009["T009: CustomAdvancedCheckDrawer Component (Table Filter)"]
    T006 --> T010["T010: ChaosDrillStudio Component & SSE Log Stream"]
    T007 --> T011["T011: TimeTravelSlider & SafetyShieldModal"]
    
    T008 & T009 & T010 & T011 --> T012["T012: Full Dashboard Assembly & Zero-Mock States"]
    T005 & T006 --> T013["T013: Docker Compose pgBackRest Sidecar & Scripts"]
```

---

## Detailed Task Breakdown

### Group A: Contracts, Shared Types & Security
- [ ] **T001**: Define backup domain interfaces, table category enums, and DTOs in `packages/shared-types/src/backups.ts`.
- [ ] **T002**: Declare OpenAPI endpoints and typed client methods in `packages/api-contracts/src/contracts/backups.ts`.
- [ ] **T003**: Register permission keys (`backups.view`, `backups.create`, `backups.drill`, `backups.restore`) in `apps/web/src/lib/permissions.ts`.
- [ ] **T004**: Register `/admin/settings/backups` and `/api/admin/backups` route guards in `apps/web/src/proxy.ts`.

### Group B: Core API Backend Implementation
- [ ] **T005**: Create `server/core-api/src/modules/backups/backups.service.ts` with Prisma table categorization and selective backup command builder.
- [ ] **T006**: Implement pre-flight health checks (disk space check, WAL queue status, S3 credential ping).
- [ ] **T007**: Implement `POST /api/v1/admin/backups/custom-check` endpoint in `backups.controller.ts`.
- [ ] **T008**: Implement `POST /api/v1/admin/backups/dr-drill` endpoint for non-destructive synthetic sandbox restore.
- [ ] **T009**: Implement `GET /api/v1/admin/backups` and `GET /api/v1/admin/backups/telemetry` for live RPO/RTO metrics.
- [ ] **T010**: Register the backups module in `server/core-api/src/app.ts`.

### Group C: Samsung One UI Admin Interface (`apps/web`)
- [ ] **T011**: Create `/admin/settings/backups/page.tsx` with Samsung One UI layout and header banner.
- [ ] **T012**: Build `TelemetryHeroBanner.tsx` featuring live RPO/RTO counters and 3-2-1-1-0 compliance indicators.
- [ ] **T013**: Build `CustomAdvancedCheckDrawer.tsx`:
  - Accordion / expandable drawer triggered by "Custom Advanced Check" button.
  - Category-grouped table selection tree with quick-select presets (All, Core Academics, Identity Only).
  - pgvector HNSW index exclusion toggle.
  - S3 media path filter toggles (raw master vs HLS chunks vs exam answer papers).
  - Pre-flight diagnostic status display.
- [ ] **T014**: Build `TimeTravelSlider.tsx` for continuous PITR time-travel scrubbing.
- [ ] **T015**: Build `ChaosDrillStudio.tsx` for launching synthetic DR drills with live SSE terminal logs.
- [ ] **T016**: Build `SafetyShieldModal.tsx` enforcing confirmation phrase matching and Dual-Admin OTP.
- [ ] **T017**: Assemble `BackupsDashboardClient.tsx` connecting all components with Zero-Mock 4 states (Loading shimmer, Empty, Error with retry, Offline).

### Group D: Infrastructure, Docker & Automated Verification
- [ ] **T018**: Update `docker-compose.yml` with PostgreSQL WAL configuration and `pgbackrest` sidecar service.
- [ ] **T019**: Create automated verification script `scripts/dr-verify.ts`.
