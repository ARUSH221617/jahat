CREATE TABLE "ExamPaper" (
 "submissionId" TEXT NOT NULL,
 "questionId" TEXT NOT NULL,
 "image" BYTEA NOT NULL CHECK (octet_length("image") <= 4194304),
 PRIMARY KEY ("submissionId","questionId"),
 FOREIGN KEY ("submissionId","questionId") REFERENCES "QuestionAnswer"("submissionId","questionId") ON DELETE CASCADE
);
