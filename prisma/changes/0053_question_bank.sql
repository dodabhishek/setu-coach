CREATE TABLE IF NOT EXISTS "QuestionBankQuestion" (
  "id" TEXT PRIMARY KEY,
  "createdById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "prompt" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'SINGLE_CHOICE',
  "options" JSONB,
  "answer" JSONB NOT NULL,
  "explanation" TEXT,
  "subject" TEXT,
  "topic" TEXT,
  "difficulty" TEXT NOT NULL DEFAULT 'MEDIUM',
  "marks" INTEGER NOT NULL DEFAULT 1,
  "tags" JSONB,
  "version" INTEGER NOT NULL DEFAULT 1,
  "isArchived" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "QuestionBankQuestion_subject_topic_difficulty_idx" ON "QuestionBankQuestion" ("subject", "topic", "difficulty");
CREATE INDEX IF NOT EXISTS "QuestionBankQuestion_isArchived_updatedAt_idx" ON "QuestionBankQuestion" ("isArchived", "updatedAt");
