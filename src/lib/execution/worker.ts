import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { ExecutionProvider } from "./provider";

const leaseMs = 120_000;
const MAX_OUTPUT = 64_000;

// Run only in the worker process. Provider requests are never replayed after
// an ambiguous dispatch; persisted tokens may safely be polled again.
export async function processExecution(provider: ExecutionProvider) {
  const now = new Date();
  const candidate = await prisma.submission.findFirst({
    where: {
      code: { not: null },
      assignment: { type: "CODING" },
      OR: [{ status: "QUEUED" }, { status: "RUNNING", executionLeaseUntil: { lte: now } }],
    },
    orderBy: { submittedAt: "asc" },
  });
  if (!candidate) return false;
  const claim = randomUUID();
  const won = await prisma.submission.updateMany({
    where: {
      id: candidate.id,
      status: candidate.status,
      executionClaim: candidate.executionClaim,
      executionLeaseUntil: candidate.executionLeaseUntil,
    },
    data: {
      status: "RUNNING",
      executionClaim: claim,
      executionLeaseUntil: new Date(Date.now() + leaseMs),
    },
  });
  if (!won.count) return false;
  const owned = { id: candidate.id, status: "RUNNING" as const, executionClaim: claim };
  async function finish(status: "ERROR" | "TIMEOUT" | "FAILED" | "PASSED", score?: number) {
    await prisma.submission.updateMany({
      where: owned,
      data: { status, score, executionClaim: null, executionLeaseUntil: null },
    });
  }
  try {
    const tests = await prisma.testCase.findMany({
      where: {
        problemId: candidate.assignmentId,
        ...(candidate.mode === "RUN_CODE" ? { isHidden: false } : {}),
      },
      orderBy: { sortOrder: "asc" },
    });
    if (!tests.length) {
      await finish("ERROR");
      return true;
    }
    if (Date.now() - candidate.submittedAt.getTime() > 30 * 60_000) {
      await finish("TIMEOUT");
      return true;
    }
    let pending = false;
    for (const test of tests) {
      const renewed = await prisma.submission.updateMany({
        where: owned,
        data: { executionLeaseUntil: new Date(Date.now() + leaseMs) },
      });
      if (!renewed.count) return true;
      let result = await prisma.testCaseResult.upsert({
        where: { submissionId_testCaseId: { submissionId: candidate.id, testCaseId: test.id } },
        create: { submissionId: candidate.id, testCaseId: test.id, passed: false },
        update: {},
      });
      if (result.completedAt) continue;
      if (!result.providerToken) {
        if (result.dispatchedAt) {
          await finish("ERROR");
          return true;
        }
        // Claim dispatch durably before sending untrusted source to the provider.
        const dispatched = await prisma.testCaseResult.updateMany({
          where: { id: result.id, dispatchedAt: null, submission: owned },
          data: { dispatchedAt: new Date() },
        });
        if (!dispatched.count) return true;
        const jobs = await provider.submit({
          language: "python",
          sourceCode: candidate.code!,
          tests: [{ input: test.input, expected: test.expected }],
        });
        if (jobs.length !== 1 || !jobs[0].token) throw new Error("Invalid provider dispatch");
        const saved = await prisma.testCaseResult.updateMany({
          where: { id: result.id, submission: owned },
          data: { providerToken: jobs[0].token },
        });
        if (!saved.count) return true;
        result = { ...result, providerToken: jobs[0].token };
      }
      const outcome = await provider.getResult(result.providerToken!);
      if (outcome.state === "pending") {
        pending = true;
        continue;
      }
      await prisma.testCaseResult.updateMany({
        where: { id: result.id, submission: owned },
        data: {
          providerStatus: outcome.statusId,
          passed: outcome.passed,
          actual: outcome.actual?.slice(0, MAX_OUTPUT) ?? null,
          error: outcome.error?.slice(0, MAX_OUTPUT) ?? null,
          completedAt: new Date(),
        },
      });
    }
    if (pending) {
      await prisma.submission.updateMany({
        where: owned,
        data: { executionClaim: null, executionLeaseUntil: new Date(Date.now() + 1_000) },
      });
    } else {
      const results = await prisma.testCaseResult.findMany({
        where: { submissionId: candidate.id },
      });
      const passed = results.filter((result) => result.passed).length;
      const status = results.some((result) => result.providerStatus === 5)
        ? "TIMEOUT"
        : results.some((result) => (result.providerStatus ?? 0) >= 6)
          ? "ERROR"
          : passed === tests.length
            ? "PASSED"
            : "FAILED";
      await finish(status, Math.round((passed / tests.length) * 10000) / 100);
    }
  } catch {
    // Retain known tokens for read-only retries. Unknown dispatch outcomes fail
    // closed on the next claim instead of submitting the source twice.
    await prisma.submission.updateMany({
      where: owned,
      data: { executionClaim: null, executionLeaseUntil: new Date(Date.now() + 5_000) },
    });
  }
  return true;
}
