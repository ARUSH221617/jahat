ALTER TABLE "ExamSubmission" ADD COLUMN "exitPenaltyApplied" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ExamExitEvent" (
    "submissionId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExamExitEvent_pkey" PRIMARY KEY ("submissionId", "eventId"),
    CONSTRAINT "ExamExitEvent_submissionId_fkey" FOREIGN KEY ("submissionId")
        REFERENCES "ExamSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
