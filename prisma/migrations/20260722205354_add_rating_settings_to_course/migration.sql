-- DropIndex
DROP INDEX "Comment_connectId_idx";

-- DropIndex
DROP INDEX "Comment_parentId_idx";

-- DropIndex
DROP INDEX "Comment_userId_idx";

-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "manualRating" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
ADD COLUMN     "ratingMode" TEXT NOT NULL DEFAULT 'approved_comments';
