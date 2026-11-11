---
description: "Task list template for feature implementation"
---

# Tasks: [FEATURE NAME]

**Input**: Design documents from `/specs/[###-feature-name]/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Jest unit/integration tests (`core-api`, `ai-service`), Flutter tests (`apps/jahat_app/test/`), and Playwright E2E (`tests/e2e/`).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions (Jahat Monorepo)

- **Web Frontend**: `apps/web/src/app/`, `apps/web/src/components/`, `apps/web/src/lib/`
- **Mobile App**: `apps/jahat_app/lib/` (pages, widgets, providers, data/daos)
- **Core API Backend**: `server/core-api/src/` (modules, middleware, db)
- **AI Microservice**: `server/ai-service/src/` (queues, services)
- **Contracts & Types**: `packages/api-contracts/`, `packages/shared-types/`
- **Tests**: `server/core-api/test/`, `apps/jahat_app/test/`, `tests/e2e/`

<!--
  ============================================================================
  IMPORTANT: The tasks below are SAMPLE TASKS for illustration purposes only.

  The /speckit-tasks command MUST replace these with actual tasks based on:
  - User stories from spec.md (with their priorities P1, P2, P3...)
  - Feature requirements from plan.md
  - Entities from data-model.md
  - Endpoints from contracts/

  Tasks MUST be organized by user story so each story can be:
  - Implemented independently
  - Tested independently
  - Delivered as an MVP increment
  ============================================================================
-->

## Phase 1: Setup & Shared Contracts

**Purpose**: Project contracts, domain models, and shared type definitions

- [ ] T001 [P] Declare domain interfaces in `packages/shared-types/src/[feature].ts`
- [ ] T002 Update OpenAPI schema in `packages/api-contracts/openapi.json`
- [ ] T003 [P] Rebuild API contracts client: `pnpm --filter @jahat/api-contracts build:contracts`

---

## Phase 2: Foundational (Core Infrastructure & Data Layer)

**Purpose**: Database schema, migrations, and service middleware that MUST be complete before ANY user story begins

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T004 Update Prisma schema in `server/core-api/prisma/schema.prisma`
- [ ] T005 Run migration and generate client: `pnpm db:migrate`
- [ ] T006 [P] Add RBAC route permissions in `server/core-api/src/middleware/auth.ts`
- [ ] T007 [P] Configure Redis error handling and queue definitions in `server/core-api/src/lib/redis.ts`
- [ ] T008 [P] [Mobile] Setup SQLite table migration and DAO in `apps/jahat_app/lib/data/daos/[feature]_dao.dart`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - [Title] (Priority: P1) 🎯 MVP

**Goal**: [Brief description of what this story delivers]

**Independent Test**: [How to verify this story works on its own]

### Tests for User Story 1

- [ ] T009 [P] [US1] Unit test for module logic in `server/core-api/test/[module].test.ts`
- [ ] T010 [P] [US1] Widget/DAO test in `apps/jahat_app/test/[feature]_test.dart`

### Implementation for User Story 1

- [ ] T011 [P] [US1] Implement service logic in `server/core-api/src/modules/[module]/[module].service.ts`
- [ ] T012 [US1] Expose REST endpoints in `server/core-api/src/modules/[module]/[module].routes.ts`
- [ ] T013 [P] [US1] [Web] Implement UI component with RTL layout in `apps/web/src/components/[feature]/[Component].tsx`
- [ ] T014 [US1] [Web] Wire page route in `apps/web/src/app/(dashboard)/dashboard/[feature]/page.tsx`
- [ ] T015 [P] [US1] [Mobile] Implement Riverpod state notifier in `apps/jahat_app/lib/providers/[feature]_provider.dart`
- [ ] T016 [US1] [Mobile] Build UI view with 4 Zero-Mock states (Loading/Empty/Error/Offline) in `apps/jahat_app/lib/pages/[feature]/[feature]_page.dart`

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - [Title] (Priority: P2)

**Goal**: [Brief description of what this story delivers]

**Independent Test**: [How to verify this story works on its own]

### Tests for User Story 2

- [ ] T017 [P] [US2] Integration test in `server/core-api/test/[module]_integration.test.ts`

### Implementation for User Story 2

- [ ] T018 [P] [US2] Implement backend operations in `server/core-api/src/modules/[module]/...`
- [ ] T019 [US2] [Web] Add interactive client view in `apps/web/src/components/...`
- [ ] T020 [US2] [Mobile] Add screen interactions and offline sync integration

**Checkpoint**: User Stories 1 and 2 work independently

---

## Phase 5: User Story 3 - [Title] (Priority: P3)

**Goal**: [Brief description of what this story delivers]

**Independent Test**: [How to verify this story works on its own]

### Implementation for User Story 3

- [ ] T021 [P] [US3] Core API routes and service handlers
- [ ] T022 [US3] UI integration and role-permission verification

**Checkpoint**: All user stories functional

---

## Phase N: Polish, Quality Gates & Zero-Mock Verification

**Purpose**: Cross-cutting verification, RTL audits, and performance checks

- [ ] T023 [P] Audit WCAG 2.2 AA accessibility, touch targets (>=48x48px), and color contrast (>=4.5:1)
- [ ] T024 [P] Verify strict LTR seekbar and KaTeX isolation on RTL screens
- [ ] T025 [P] Verify all mobile screens implement 4 states (Loading shimmer, Empty illustration, Error retry, Offline badge)
- [ ] T026 Run full test suites: `turbo run test` and `turbo run check`

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - [Title] (Priority: P3)

**Goal**: [Brief description of what this story delivers]

**Independent Test**: [How to verify this story works on its own]

### Tests for User Story 3 (OPTIONAL - only if tests requested) ⚠️

- [ ] T024 [P] [US3] Contract test for [endpoint] in tests/contract/test_[name].py
- [ ] T025 [P] [US3] Integration test for [user journey] in tests/integration/test_[name].py

### Implementation for User Story 3

- [ ] T026 [P] [US3] Create [Entity] model in src/models/[entity].py
- [ ] T027 [US3] Implement [Service] in src/services/[service].py
- [ ] T028 [US3] Implement [endpoint/feature] in src/[location]/[file].py

**Checkpoint**: All user stories should now be independently functional

---

[Add more user story phases as needed, following the same pattern]

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] TXXX [P] Documentation updates in docs/
- [ ] TXXX Code cleanup and refactoring
- [ ] TXXX Performance optimization across all stories
- [ ] TXXX [P] Additional unit tests (if requested) in tests/unit/
- [ ] TXXX Security hardening
- [ ] TXXX Run quickstart.md validation

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel (if staffed)
  - Or sequentially in priority order (P1 → P2 → P3)
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P2)**: Can start after Foundational (Phase 2) - May integrate with US1 but should be independently testable
- **User Story 3 (P3)**: Can start after Foundational (Phase 2) - May integrate with US1/US2 but should be independently testable

### Within Each User Story

- Tests (if included) MUST be written and FAIL before implementation
- Models before services
- Services before endpoints
- Core implementation before integration
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- All Foundational tasks marked [P] can run in parallel (within Phase 2)
- Once Foundational phase completes, all user stories can start in parallel (if team capacity allows)
- All tests for a user story marked [P] can run in parallel
- Models within a story marked [P] can run in parallel
- Different user stories can be worked on in parallel by different team members

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together (if tests requested):
Task: "Contract test for [endpoint] in tests/contract/test_[name].py"
Task: "Integration test for [user journey] in tests/integration/test_[name].py"

# Launch all models for User Story 1 together:
Task: "Create [Entity1] model in src/models/[entity1].py"
Task: "Create [Entity2] model in src/models/[entity2].py"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1
   - Developer B: User Story 2
   - Developer C: User Story 3
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
