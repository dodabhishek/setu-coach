-- Additive upgrade for existing databases created from the current Prisma schema.
ALTER TABLE "Submission" ADD COLUMN "executionClaim" TEXT;
ALTER TABLE "Submission" ADD COLUMN "executionLeaseUntil" TIMESTAMP(3);
ALTER TABLE "TestCaseResult" ADD COLUMN "providerToken" TEXT;
ALTER TABLE "TestCaseResult" ADD COLUMN "providerStatus" INTEGER;
ALTER TABLE "TestCaseResult" ADD COLUMN "dispatchedAt" TIMESTAMP(3);
ALTER TABLE "TestCaseResult" ADD COLUMN "completedAt" TIMESTAMP(3);
