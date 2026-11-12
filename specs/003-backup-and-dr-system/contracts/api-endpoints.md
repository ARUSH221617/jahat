# API Contracts: Backup, DR & Custom Advanced Check (`contracts/api-endpoints.md`)

**Branch**: `003-backup-and-dr-system` | **Spec**: [spec.md](../spec.md)

---

## 1. REST Endpoints

### 1.1. `GET /api/v1/admin/backups/telemetry`
- **Permission**: `backups.view`
- **Description**: Returns live RPO/RTO metrics, 3-2-1-1-0 compliance status, and storage breakdown.
- **Response 200**:
```json
{
  "currentRpoSeconds": 18,
  "rpoStatus": "HEALTHY",
  "lastWalArchivedAt": "2026-11-12T21:55:40Z",
  "projectedRtoSeconds": 245,
  "lastSuccessfulDrillAt": "2026-11-12T03:30:00Z",
  "compliance32110": {
    "localNvme": true,
    "standbyReplica": true,
    "offsiteS3": true,
    "immutableWorm": true
  },
  "storageBreakdown": {
    "relationalDbBytes": 4294967296,
    "vectorEmbeddingsBytes": 1073741824,
    "rawVideosBytes": 858993459200,
    "hlsSegmentsBytes": 429496729600,
    "examSubmissionsBytes": 21474836480,
    "totalBackupBytes": 1315579068416
  }
}
```

---

### 1.2. `GET /api/v1/admin/backups/tables`
- **Permission**: `backups.view`
- **Description**: Returns the list of all database tables grouped by category for the Custom Advanced Check drawer.
- **Response 200**:
```json
{
  "categories": [
    {
      "category": "IDENTITY",
      "labelFa": "هویت و دسترسی کاربران",
      "tables": [
        { "name": "User", "estimatedRows": 15420, "isPiiSensitive": true },
        { "name": "Device", "estimatedRows": 22100, "isPiiSensitive": false },
        { "name": "Session", "estimatedRows": 8450, "isPiiSensitive": true }
      ]
    },
    {
      "category": "CURRICULUM",
      "labelFa": "دوره‌ها و نقشه‌های یادگیری",
      "tables": [
        { "name": "Course", "estimatedRows": 45, "isPiiSensitive": false },
        { "name": "Chapter", "estimatedRows": 240, "isPiiSensitive": false },
        { "name": "Lesson", "estimatedRows": 1200, "isPiiSensitive": false },
        { "name": "Roadmap", "estimatedRows": 35, "isPiiSensitive": false },
        { "name": "LessonProgress", "estimatedRows": 345000, "isPiiSensitive": false }
      ]
    },
    {
      "category": "EXAMS",
      "labelFa": "آزمون‌ها و پاسخ‌برگ‌ها",
      "tables": [
        { "name": "Exam", "estimatedRows": 320, "isPiiSensitive": false },
        { "name": "Question", "estimatedRows": 4500, "isPiiSensitive": false },
        { "name": "Submission", "estimatedRows": 78000, "isPiiSensitive": true }
      ]
    },
    {
      "category": "AI_VECTOR",
      "labelFa": "هوش مصنوعی و امبدینگ‌های برداری",
      "tables": [
        { "name": "Document", "estimatedRows": 18500, "hasVectorExtension": true },
        { "name": "Chat", "estimatedRows": 12500, "hasVectorExtension": false }
      ]
    }
  ]
}
```

---

### 1.3. `POST /api/v1/admin/backups/custom-check`
- **Permission**: `backups.create`
- **Description**: Executes pre-flight consistency checks and runs a selective custom backup based on table/media filters.
- **Request Body**:
```json
{
  "scope": "SELECTIVE",
  "includedTables": ["User", "Course", "Chapter", "Lesson", "Exam", "Submission"],
  "excludeVectorIndexes": true,
  "mediaPaths": {
    "includeRawMasters": false,
    "includeHlsSegments": false,
    "includeExamSubmissions": true,
    "includeAvatars": true
  },
  "compressionLevel": 6,
  "runPreflightCheck": true
}
```
- **Response 202 (Accepted)**:
```json
{
  "jobId": "job_custom_981247",
  "status": "RUNNING",
  "preflightReport": {
    "diskSpaceFreeBytes": 429496729600,
    "diskSpaceOk": true,
    "walQueueBacklog": 2,
    "walQueueOk": true,
    "s3Writable": true
  },
  "streamUrl": "/api/v1/admin/backups/stream/job_custom_981247"
}
```

---

### 1.4. `POST /api/v1/admin/backups/dr-drill`
- **Permission**: `backups.drill`
- **Description**: Triggers an automated non-destructive synthetic sandbox restore drill.
- **Request Body**:
```json
{
  "drillType": "SYNTHETIC_RESTORE",
  "targetTimestamp": "LATEST"
}
```
- **Response 200**:
```json
{
  "drillId": "drill_20261112_01",
  "status": "PASSED",
  "rtoDurationSeconds": 194,
  "assertionsPassed": 4,
  "totalAssertions": 4,
  "verifiedCounts": {
    "users": 15420,
    "courses": 45,
    "exams": 320,
    "pgvectorSimilarityTest": true
  }
}
```
