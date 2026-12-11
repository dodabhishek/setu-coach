CREATE TABLE IF NOT EXISTS "CourseLessonResource" (
  "id" TEXT PRIMARY KEY,
  "lessonId" TEXT NOT NULL REFERENCES "CourseLesson"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "byteSize" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUARANTINED',
  "durationSec" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "CourseLessonResource_lessonId_status_idx" ON "CourseLessonResource" ("lessonId", "status");
