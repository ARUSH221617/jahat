-- CreateTable
CREATE TABLE "BackupJob" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "sizeBytes" BIGINT NOT NULL DEFAULT 0,
    "compressedBytes" BIGINT NOT NULL DEFAULT 0,
    "compressionRatio" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "tablesIncluded" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "walStartLsn" TEXT NOT NULL DEFAULT '',
    "walStopLsn" TEXT NOT NULL DEFAULT '',
    "s3Key" TEXT NOT NULL DEFAULT '',
    "checksum" TEXT NOT NULL DEFAULT '',
    "error" TEXT,
    "createdBy" TEXT,
    "note" TEXT,
    "label" TEXT,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "executionLogSummary" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BackupJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BackupJob_status_idx" ON "BackupJob"("status");

-- CreateIndex
CREATE INDEX "BackupJob_startedAt_idx" ON "BackupJob"("startedAt");
