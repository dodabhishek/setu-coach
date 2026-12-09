import { beforeEach, describe, expect, it, vi } from "vitest";
import { processExecution } from "./worker";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    submission: { findFirst: vi.fn(), updateMany: vi.fn() },
    testCase: { findMany: vi.fn() },
    testCaseResult: { upsert: vi.fn(), updateMany: vi.fn(), findMany: vi.fn() },
  },
}));
const provider = { submit: vi.fn(), getResult: vi.fn() };
describe("durable execution worker", () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    vi.mocked(prisma.submission.findFirst).mockResolvedValue({
      id: "sub1",
      assignmentId: "a1",
      status: "QUEUED",
      mode: "RUN_CODE",
      code: "print(1)",
      submittedAt: new Date(),
      executionClaim: null,
      executionLeaseUntil: null,
    } as never);
    vi.mocked(prisma.submission.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.testCase.findMany).mockResolvedValue([
      { id: "t1", input: "", expected: "1" },
    ] as never);
  });
  it("does not dispatch when another worker wins the claim", async () => {
    vi.mocked(prisma.submission.updateMany).mockResolvedValue({ count: 0 });
    expect(await processExecution(provider)).toBe(false);
    expect(provider.submit).not.toHaveBeenCalled();
  });
  it("fails an ambiguous dispatch rather than replaying source", async () => {
    vi.mocked(prisma.testCaseResult.upsert).mockResolvedValue({
      id: "r1",
      dispatchedAt: new Date(),
      providerToken: null,
      completedAt: null,
    } as never);
    await processExecution(provider);
    expect(provider.submit).not.toHaveBeenCalled();
    expect(prisma.submission.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "ERROR" }) }),
    );
  });
  it("resumes a persisted token and saves the completed result", async () => {
    vi.mocked(prisma.testCaseResult.upsert).mockResolvedValue({
      id: "r1",
      providerToken: "token1",
      completedAt: null,
    } as never);
    vi.mocked(prisma.testCaseResult.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.testCaseResult.findMany).mockResolvedValue([
      { passed: true, providerStatus: 3 },
    ] as never);
    provider.getResult.mockResolvedValue({
      state: "completed",
      statusId: 3,
      passed: true,
      actual: "1",
      error: null,
    });
    await processExecution(provider);
    expect(provider.submit).not.toHaveBeenCalled();
    expect(provider.getResult).toHaveBeenCalledWith("token1");
    expect(prisma.submission.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "PASSED", score: 100 }) }),
    );
  });
});
