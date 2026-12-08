import { SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";
import { HttpCodeExecutor } from "./executor";

export async function processQueuedSubmission(submissionId: string) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { assignment: { include: { coding: { include: { testCases: true } } } } },
  });
  if (
    !submission ||
    submission.assignment.type !== "CODING" ||
    !submission.assignment.coding ||
    !submission.code
  ) {
    throw new Error("Coding submission not found");
  }
  if (submission.status !== SubmissionStatus.QUEUED) return submission;

  const configuration = getEnv();
  if (!configuration.EXECUTION_API_URL || !configuration.EXECUTION_API_KEY) {
    throw new Error("Code execution service is not configured");
  }

  await prisma.submission.update({
    where: { id: submissionId },
    data: { status: SubmissionStatus.RUNNING },
  });
  const visibleOnly = submission.mode === "RUN_CODE";
  const testCases = submission.assignment.coding.testCases.filter(
    (testCase) => !visibleOnly || !testCase.isHidden,
  );
  const executor = new HttpCodeExecutor(
    configuration.EXECUTION_API_URL,
    configuration.EXECUTION_API_KEY,
  );
  const results: Array<{
    testCaseId: string;
    passed: boolean;
    actual?: string;
    durationMs?: number;
    error?: string;
  }> = [];

  for (const testCase of testCases) {
    try {
      const result = await executor.execute({
        sourceCode: submission.code,
        stdin: testCase.input,
        expectedOutput: testCase.expected,
      });
      results.push({
        testCaseId: testCase.id,
        passed: result.status === "PASSED",
        actual: result.stdout,
        durationMs: result.durationMs,
        error: result.stderr,
      });
    } catch (error) {
      results.push({
        testCaseId: testCase.id,
        passed: false,
        error: error instanceof Error ? error.message : "Executor failure",
      });
    }
  }

  const passed = results.filter((result) => result.passed).length;
  const hasTimeout = results.some((result) => result.error?.toLowerCase().includes("timeout"));
  const hasError = results.some(
    (result) => result.error && !result.error.toLowerCase().includes("timeout"),
  );
  const status = hasTimeout
    ? SubmissionStatus.TIMEOUT
    : hasError
      ? SubmissionStatus.ERROR
      : passed === results.length
        ? SubmissionStatus.PASSED
        : SubmissionStatus.FAILED;
  const score = results.length === 0 ? 0 : Math.round((passed / results.length) * 10000) / 100;

  return prisma.$transaction(async (transaction) => {
    await transaction.testCaseResult.deleteMany({ where: { submissionId } });
    await transaction.testCaseResult.createMany({
      data: results.map((result) => ({ submissionId, ...result })),
    });
    return transaction.submission.update({ where: { id: submissionId }, data: { status, score } });
  });
}
