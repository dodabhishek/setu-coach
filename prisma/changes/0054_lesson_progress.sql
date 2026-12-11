-- Add learner lesson progress for marketplace course playback.
CREATE TABLE IF NOT EXISTS "LessonProgress" (
  "id" TEXT PRIMARY KEY,
  "enrollmentId" TEXT NOT NULL REFERENCES "MarketplaceEnrollment"("id") ON DELETE CASCADE,
  "lessonId" TEXT NOT NULL REFERENCES "CourseLesson"("id") ON DELETE CASCADE,
  "watchedSecs" INTEGER NOT NULL DEFAULT 0,
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "LessonProgress_enrollmentId_lessonId_key"
  ON "LessonProgress" ("enrollmentId", "lessonId");
