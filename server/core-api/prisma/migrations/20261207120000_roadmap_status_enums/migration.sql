-- Roadmap status columns: String -> Prisma enums (A3, closes G24).
--
-- The roadmap tables have never had a migration of their own (they were
-- created with `prisma db push`), so this file is self-contained: it creates
-- the four tables when they are absent, and converts the status columns when
-- they still are text. Both paths are guarded, so it applies on a database
-- maintained by db push and on a fresh `migrate deploy`.
--
-- Stray values are mapped BEFORE the column type changes: an ALTER TYPE
-- fails on any value outside the new enum. The mapping covers the vocabulary
-- of the deleted roadmaps.service.ts (MASTERED) and case variants.

-- CreateEnum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'RoadmapNodeType') THEN
        CREATE TYPE "RoadmapNodeType" AS ENUM ('VIDEO_LESSON', 'READING_LESSON', 'MINI_EXAM', 'BOSS_BATTLE', 'FINAL_EXAM', 'CONSULTATION', 'TASK');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NodeUnlockType') THEN
        CREATE TYPE "NodeUnlockType" AS ENUM ('PREVIOUS_COMPLETED', 'MIN_SCORE', 'STARS_COUNT', 'MANUAL_BY_ADMIN');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'UserRoadmapStatus') THEN
        CREATE TYPE "UserRoadmapStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NodeProgressStatus') THEN
        CREATE TYPE "NodeProgressStatus" AS ENUM ('LOCKED', 'AVAILABLE', 'IN_PROGRESS', 'COMPLETED', 'FAILED');
    END IF;
END $$;

-- CreateTable (only where the tables do not exist yet)
CREATE TABLE IF NOT EXISTS "Roadmap" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "gradeId" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "canvasConfig" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Roadmap_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "RoadmapNode" (
    "id" TEXT NOT NULL,
    "roadmapId" TEXT NOT NULL,
    "chapterId" TEXT,
    "lessonId" TEXT,
    "examId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "RoadmapNodeType" NOT NULL DEFAULT 'VIDEO_LESSON',
    "order" INTEGER NOT NULL DEFAULT 0,
    "positionX" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "positionY" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "xpReward" INTEGER NOT NULL DEFAULT 50,
    "gemsReward" INTEGER NOT NULL DEFAULT 5,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "unlockType" "NodeUnlockType" NOT NULL DEFAULT 'PREVIOUS_COMPLETED',
    "unlockScore" DOUBLE PRECISION,
    "requiredNodeId" TEXT,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RoadmapNode_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "UserRoadmap" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roadmapId" TEXT NOT NULL,
    "status" "UserRoadmapStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "currentOrder" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserRoadmap_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "UserNodeProgress" (
    "id" TEXT NOT NULL,
    "userRoadmapId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "NodeProgressStatus" NOT NULL DEFAULT 'LOCKED',
    "score" DOUBLE PRECISION,
    "stars" INTEGER NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserNodeProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (only where they do not exist yet)
CREATE UNIQUE INDEX IF NOT EXISTS "Roadmap_courseId_key" ON "Roadmap"("courseId");
CREATE INDEX IF NOT EXISTS "Roadmap_courseId_idx" ON "Roadmap"("courseId");
CREATE INDEX IF NOT EXISTS "RoadmapNode_roadmapId_order_idx" ON "RoadmapNode"("roadmapId", "order");
CREATE INDEX IF NOT EXISTS "RoadmapNode_requiredNodeId_idx" ON "RoadmapNode"("requiredNodeId");
CREATE UNIQUE INDEX IF NOT EXISTS "UserRoadmap_userId_roadmapId_key" ON "UserRoadmap"("userId", "roadmapId");
CREATE INDEX IF NOT EXISTS "UserNodeProgress_userId_status_idx" ON "UserNodeProgress"("userId", "status");
CREATE UNIQUE INDEX IF NOT EXISTS "UserNodeProgress_userRoadmapId_nodeId_key" ON "UserNodeProgress"("userRoadmapId", "nodeId");

-- AddForeignKey (only where they do not exist yet)
-- The referenced tables are db-push-only in this repo and may be absent on a
-- bare database; each FK is added only when its target table exists.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'Course')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Roadmap_courseId_fkey') THEN
        ALTER TABLE "Roadmap" ADD CONSTRAINT "Roadmap_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RoadmapNode_requiredNodeId_fkey') THEN
        ALTER TABLE "RoadmapNode" ADD CONSTRAINT "RoadmapNode_requiredNodeId_fkey" FOREIGN KEY ("requiredNodeId") REFERENCES "RoadmapNode"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RoadmapNode_roadmapId_fkey') THEN
        ALTER TABLE "RoadmapNode" ADD CONSTRAINT "RoadmapNode_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'CourseChapter')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RoadmapNode_chapterId_fkey') THEN
        ALTER TABLE "RoadmapNode" ADD CONSTRAINT "RoadmapNode_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "CourseChapter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'CourseLesson')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RoadmapNode_lessonId_fkey') THEN
        ALTER TABLE "RoadmapNode" ADD CONSTRAINT "RoadmapNode_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "CourseLesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    -- `Exam` is itself db-push-only in this repo; add the FK only where the table exists.
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'Exam')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RoadmapNode_examId_fkey') THEN
        ALTER TABLE "RoadmapNode" ADD CONSTRAINT "RoadmapNode_examId_fkey" FOREIGN KEY ("examId") REFERENCES "Exam"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserRoadmap_userId_fkey') THEN
        ALTER TABLE "UserRoadmap" ADD CONSTRAINT "UserRoadmap_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserRoadmap_roadmapId_fkey') THEN
        ALTER TABLE "UserRoadmap" ADD CONSTRAINT "UserRoadmap_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserNodeProgress_userRoadmapId_fkey') THEN
        ALTER TABLE "UserNodeProgress" ADD CONSTRAINT "UserNodeProgress_userRoadmapId_fkey" FOREIGN KEY ("userRoadmapId") REFERENCES "UserRoadmap"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserNodeProgress_nodeId_fkey') THEN
        ALTER TABLE "UserNodeProgress" ADD CONSTRAINT "UserNodeProgress_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "RoadmapNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'User')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserNodeProgress_userId_fkey') THEN
        ALTER TABLE "UserNodeProgress" ADD CONSTRAINT "UserNodeProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Convert the status columns on a database where they were created as text.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'UserNodeProgress' AND column_name = 'status' AND data_type = 'text'
    ) THEN
        UPDATE "UserNodeProgress" SET "status" = 'COMPLETED'
        WHERE "status" IN ('MASTERED', 'DONE', 'PASSED', 'completed', 'mastered');
        UPDATE "UserNodeProgress" SET "status" = 'IN_PROGRESS'
        WHERE "status" IN ('STARTED', 'in_progress', 'started');
        UPDATE "UserNodeProgress" SET "status" = 'LOCKED'
        WHERE "status" NOT IN ('LOCKED', 'AVAILABLE', 'IN_PROGRESS', 'COMPLETED', 'FAILED');

        -- Drop the text default first: Postgres validates it against the new
        -- type during ALTER TYPE, before USING can apply.
        ALTER TABLE "UserNodeProgress" ALTER COLUMN "status" DROP DEFAULT;
        ALTER TABLE "UserNodeProgress"
            ALTER COLUMN "status" TYPE "NodeProgressStatus" USING ("status"::text::"NodeProgressStatus");
        ALTER TABLE "UserNodeProgress" ALTER COLUMN "status" SET DEFAULT 'LOCKED';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'UserRoadmap' AND column_name = 'status' AND data_type = 'text'
    ) THEN
        UPDATE "UserRoadmap" SET "status" = 'COMPLETED'
        WHERE "status" IN ('MASTERED', 'DONE', 'completed', 'mastered');
        UPDATE "UserRoadmap" SET "status" = 'IN_PROGRESS'
        WHERE "status" NOT IN ('IN_PROGRESS', 'COMPLETED');

        ALTER TABLE "UserRoadmap" ALTER COLUMN "status" DROP DEFAULT;
        ALTER TABLE "UserRoadmap"
            ALTER COLUMN "status" TYPE "UserRoadmapStatus" USING ("status"::text::"UserRoadmapStatus");
        ALTER TABLE "UserRoadmap" ALTER COLUMN "status" SET DEFAULT 'IN_PROGRESS';
    END IF;
END $$;
