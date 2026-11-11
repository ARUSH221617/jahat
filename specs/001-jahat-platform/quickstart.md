# Phase 1 Quickstart & Validation Guide: Jahat Platform

**Feature**: `001-jahat-platform`  
**Status**: Completed  
**Artifact**: `specs/001-jahat-platform/quickstart.md`

This guide details the step-by-step procedure to set up, run, and validate the Jahat platform services and educational learning workflows.

---

## 1. Prerequisites & Environment

Ensure the following tools are installed:
- **Node.js**: `v22.x` or later
- **pnpm**: `v10.5.x` (`corepack enable pnpm`)
- **Docker & Docker Compose**: PostgreSQL 16 & Redis 7
- **Flutter SDK**: `v3.19.6`+ with Dart `3.6.x` (for mobile)
- **PowerShell**: `pwsh 7.x` or Windows PowerShell

---

## 2. Infrastructure Setup & Database Bootstrap

### 2.1 Start Postgres & Redis Containers
```bash
docker compose up -d jahat-postgres jahat-redis
```

### 2.2 Install Dependencies Across Monorepo
```bash
pnpm install
```

### 2.3 Run Prisma Migrations & Seed Baseline Data
```bash
# Run migration
pnpm db:migrate

# Seed courses, teachers, and default settings
pnpm db:seed
```

### 2.4 Compile Shared Packages & API Contracts
```bash
pnpm --filter @jahat/shared-types build
pnpm --filter @jahat/api-contracts build:contracts
```

---

## 3. Starting Services

Run all services concurrently via Turborepo:
```bash
pnpm dev
```

Service endpoints will become available at:
- **Web Portal (`apps/web`)**: `http://localhost:3000`
- **Core API (`server/core-api`)**: `http://localhost:3001` (Docs: `http://localhost:3001/docs`)
- **AI Service (`server/ai-service`)**: `http://localhost:3002`

---

## 4. End-to-End Validation Scenarios

### 4.1 Scenario A: Authenticate & Request Course Stream
1. Request OTP for testing phone number:
   ```bash
   curl -X POST http://localhost:3001/api/v1/auth/send-otp \
     -H "Content-Type: application/json" \
     -d '{"phoneNumber": "09120000000"}'
   ```
   *Expected Response*: `{ "success": true, "data": { "sent": true } }`

2. Verify OTP code (`123456` in local dev/seed environment):
   ```bash
   curl -X POST http://localhost:3001/api/v1/auth/verify-otp \
     -H "Content-Type: application/json" \
     -d '{"phoneNumber": "09120000000", "code": "123456"}'
   ```
   *Capture returned `accessToken`*.

3. Fetch signed video stream URL:
   ```bash
   curl -X GET http://localhost:3001/api/v1/lessons/les_sample_1/stream \
     -H "Authorization: Bearer <TOKEN>"
   ```
   *Expected Response*: JSON containing `.m3u8` playlist URL and saved playback timestamp.

### 4.2 Scenario B: Visual Roadmap Cycle Validation
Attempt to update a course roadmap with a circular dependency to confirm Kahn's validation algorithm:
```bash
curl -X PUT http://localhost:3001/api/v1/courses/crs_sample_1/roadmap \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "nodes": [{"id": "n1"}, {"id": "n2"}],
    "edges": [{"sourceNodeId": "n1", "targetNodeId": "n2"}, {"sourceNodeId": "n2", "targetNodeId": "n1"}]
  }'
```
*Expected Response*: `400 Bad Request` with `CYCLIC_DEPENDENCY_DETECTED`.

### 4.3 Scenario C: Run Automated Test Suites
Execute the automated test suites to verify system health:
```bash
# Run unit tests across packages
pnpm --filter @jahat/core-api test

# Run mobile widget & DAO tests
cd apps/jahat_app && flutter test

# Run Playwright web e2e journeys
pnpm exec playwright test
```
