# 📋 Specification & Implementation Plan: Enterprise Backup & DR System (`backup-system-implementation-plan.md`)

> **Comprehensive Engineering Plan, Service Configuration, CLI Tooling, and Rollout Phases for the Jahat Platform Backup System.**  
> *Target Components: PostgreSQL 16 + pgvector, MinIO/S3 Media Buckets, Redis 7 / BullMQ, and Admin Dashboard.*

---

## ۱. Overview & Scope

This specification details the technical implementation steps to deploy the continuous data protection (CDP) and disaster recovery (DR) architecture outlined in [backup-architecture-big-learning-platform.md](file:///C:/Users/reza2/.gemini/antigravity/brain/23708ff5-3635-4429-ba5a-f68c78eeb076/backup-architecture-big-learning-platform.md).

### Implementation Phases:
1. **Phase 1: Database Engine Hardening & pgBackRest Sidecar** (Days 1–3)
2. **Phase 2: Object Storage Versioning & WORM Policy** (Days 4–5)
3. **Phase 3: Redis / BullMQ Persistence & Idempotency** (Days 6–7)
4. **Phase 4: Automated DR Verification Engine (CAVE Runner)** (Days 8–10)
5. **Phase 5: Core API Backend Endpoints & Permissions** (Days 11–13)
6. **Phase 6: Samsung One UI Admin Backup Console** (Days 14–18)

---

## ۲. Phase 1: PostgreSQL 16 + pgvector with pgBackRest

### ۲.۱. Docker Compose Integration
Update [docker-compose.yml](file:///d:/arush/jahat/docker-compose.yml) to configure PostgreSQL Write-Ahead Log (WAL) archiving and add the dedicated `pgbackrest` sidecar service:

```yaml
  postgres:
    image: pgvector/pgvector:pg16
    container_name: jahat-postgres
    restart: always
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-postgres}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-postgres_password}
      POSTGRES_DB: ${POSTGRES_DB:-jahat}
    command: >
      postgres
      -c wal_level=replica
      -c archive_mode=on
      -c archive_command="pgbackrest --stanza=jahat-cluster archive-push %p"
      -c max_wal_senders=10
      -c max_wal_size=4GB
      -c min_wal_size=512MB
      -c checkpoint_completion_target=0.9
      -c wal_compression=on
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - pgbackrest-config:/etc/pgbackrest
      - pgbackrest-spool:/var/spool/pgbackrest
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d jahat"]
      interval: 5s
      timeout: 5s
      retries: 5

  pgbackrest:
    image: pgbackrest/pgbackrest:2.54
    container_name: jahat-pgbackrest
    restart: always
    environment:
      - PGBACKREST_STANZA=jahat-cluster
      - PGBACKREST_REPO1_TYPE=s3
      - PGBACKREST_REPO1_S3_ENDPOINT=${S3_ENDPOINT}
      - PGBACKREST_REPO1_S3_BUCKET=${S3_BACKUP_BUCKET:-jahat-backups}
      - PGBACKREST_REPO1_S3_KEY=${S3_ACCESS_KEY_ID}
      - PGBACKREST_REPO1_S3_KEY_SECRET=${S3_SECRET_ACCESS_KEY}
      - PGBACKREST_REPO1_S3_REGION=${S3_REGION:-us-east-1}
      - PGBACKREST_REPO1_CIPHER_TYPE=aes-256-cbc
      - PGBACKREST_REPO1_CIPHER_PASS=${BACKUP_ENCRYPTION_SECRET}
    volumes:
      - pgdata:/var/lib/postgresql/data:ro
      - pgbackrest-config:/etc/pgbackrest
      - pgbackrest-spool:/var/spool/pgbackrest
    depends_on:
      postgres:
        condition: service_healthy
```

### ۲.۲. Scheduled Cron Backup Cycles
Within the `pgbackrest` sidecar or host systemd timer:
- **Continuous:** WAL archiving pushes segments immediately as they rotate (RPO $< 10$ seconds).
- **Daily at 02:00 UTC:** Differential backup (`pgbackrest --type=diff backup`).
- **Weekly on Sunday at 01:00 UTC:** Full cluster base backup (`pgbackrest --type=full backup`).
- **Retention:** Keep 4 full backups (28 days) and 14 differential backups.

---

## ۳. Phase 2: Object Storage Versioning, WORM & HLS Key Strategy

### ۳.۱. S3 Bucket Policy & Lifecycle Configuration
Implement an initialization script [scripts/init-s3-backup-policies.ts](file:///d:/arush/jahat/scripts/) utilizing `@aws-sdk/client-s3`:

```typescript
// Enable S3 Bucket Versioning
await s3.send(new PutBucketVersioningCommand({
  Bucket: bucketName,
  VersioningConfiguration: { Status: "Enabled" }
}));

// Set Lifecycle Rules for Raw Video Masters vs. HLS Chunks
await s3.send(new PutBucketLifecycleConfigurationCommand({
  Bucket: bucketName,
  LifecycleConfiguration: {
    Rules: [
      {
        ID: "archive-raw-videos-to-cold",
        Filter: { Prefix: "raw/" },
        Status: "Enabled",
        Transitions: [
          { Days: 14, StorageClass: "GLACIER" }
        ],
        NoncurrentVersionExpiration: { NoncurrentDays: 90 }
      },
      {
        ID: "cleanup-stale-draft-uploads",
        Filter: { Prefix: "temp-transcode/" },
        Status: "Enabled",
        Expiration: { Days: 3 }
      }
    ]
  }
}));
```

### ۳.۲. WORM Compliance Lock for Student Submissions
For the `submissions/` prefix (exam answer scans and student uploads from [schema.prisma](file:///d:/arush/jahat/server/core-api/prisma/schema.prisma#L61)), enable S3 Object Lock in `COMPLIANCE` mode with a mandatory 3-year legal hold to prevent tampering or premature deletion.

---

## ۴. Phase 3: Redis BullMQ State & Consumer Idempotency

### ۴.۱. Redis Persistence Configuration
Update the `redis` service in [docker-compose.yml](file:///d:/arush/jahat/docker-compose.yml#L143-L156):
```yaml
  redis:
    image: redis:7-alpine
    container_name: jahat-redis
    restart: always
    command: >
      redis-server
      --appendonly yes
      --appendfsync everysec
      --auto-aof-rewrite-percentage 100
      --auto-aof-rewrite-min-size 64mb
      --save 900 1
      --save 300 10
    ports:
      - "6379:6379"
    volumes:
      - redisdata:/data
```

### ۴.۲. BullMQ Job Idempotency Guardrail
All jobs across `video.transcode`, `ai.quiz`, and `ai.exam` must implement idempotency checks:
- Before transcode starts, inspect `VideoAsset` in PostgreSQL and check S3 for existing master playlists.
- Use atomic Redis job locks (`token` + `jobId`) with auto-release TTL.

---

## ۵. Phase 4: Continuous Automated Verification Engine (CAVE)

The platform must never rely on untested backups. We introduce [scripts/dr-verify.ts](file:///d:/arush/jahat/scripts/) executed daily via a GitHub Action or local systemd cron:

```mermaid
flowchart TD
    Start["Daily Scheduled Trigger\n(03:30 UTC)"] --> SpinUp["1. Spin up ephemeral container\n'jahat-postgres-dr-test'"]
    SpinUp --> PullBackup["2. Fetch latest pgBackRest base\n+ replay WAL files to target PITR"]
    PullBackup --> SmokeTest["3. Execute Sanity & Consistency Checks\n- Count Users > 100\n- Count Courses > 5\n- Cosine Distance Query on pgvector"]
    SmokeTest --> Eval{Did all assertions pass?}
    Eval -- Yes --> ReportSuccess["4. Log Success & Post Metric\nRTO recorded: 3m 45s\nRPO: 0 loss"]
    Eval -- No --> ReportFailure["4. Send PagerDuty / Telegram Alert\n'🚨 DR RESTORE FAILED'"]
    ReportSuccess --> Teardown["5. Destroy ephemeral container & wipe volume"]
    ReportFailure --> Teardown
```

---

## ۶. Phase 5: Core API Backend Endpoints & Permissions

Register new administrative endpoints in [server/core-api/src/modules/](file:///d:/arush/jahat/server/core-api/):

| Endpoint | Method | Permission Required | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/v1/admin/backups` | `GET` | `backups.view` | List historical backups, sizes, types, and current RPO lag |
| `/api/v1/admin/backups/trigger` | `POST` | `backups.create` | Initiate an immediate on-demand full or differential backup |
| `/api/v1/admin/backups/dr-drill` | `POST` | `backups.drill` | Trigger an isolated synthetic sandbox restore drill |
| `/api/v1/admin/backups/restore` | `POST` | `backups.restore` | Emergency Point-In-Time Recovery (Enforces 2FA + Confirmation token) |
| `/api/v1/admin/backups/stream` | `GET` (SSE) | `backups.view` | Real-time progress stream of ongoing backup/restore tasks |

---

## ۷. Phase 6: Admin Experience & UI Implementation

The frontend interface will be located at:
- Page Route: `apps/web/src/app/(admin)/admin/settings/backups/page.tsx`
- Layout & Proxy: Register in [apps/web/src/proxy.ts](file:///d:/arush/jahat/apps/web/src/proxy.ts) and [apps/web/src/lib/permissions.ts](file:///d:/arush/jahat/apps/web/src/lib/permissions.ts).
- UI Framework: Samsung One UI 6.x aesthetic conforming to [DESIGN-admin.md](file:///d:/arush/jahat/DESIGN-admin.md).
