CREATE TABLE "ReviewCard" (
 "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
 "questionId" TEXT, "front" TEXT NOT NULL, "back" TEXT NOT NULL,
 "box" INTEGER NOT NULL DEFAULT 0, "revision" INTEGER NOT NULL DEFAULT 0,
 "dueAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("userId","questionId")
);
CREATE INDEX "ReviewCard_userId_dueAt_idx" ON "ReviewCard"("userId","dueAt");
CREATE TABLE "Recall" (
 "id" TEXT PRIMARY KEY, "cardId" TEXT NOT NULL REFERENCES "ReviewCard"("id") ON DELETE CASCADE,
 "remembered" BOOLEAN NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Recall_cardId_idx" ON "Recall"("cardId");
ALTER TABLE "User" ADD COLUMN "learningPreferences" JSONB;
