-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'SUPER_WRITER';

-- CreateTable
CREATE TABLE "PostAction" (
    "id" TEXT NOT NULL,
    "postId" TEXT,
    "action" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PostAction_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "PostAction" ADD CONSTRAINT "PostAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
