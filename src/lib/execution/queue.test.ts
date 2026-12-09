import { beforeEach, describe, expect, it, vi } from "vitest";
import { queueCoding } from "./queue";
import { getCurrentUser } from "@/lib/auth/request";

const tx = vi.hoisted(() => ({
  assignment: { findFirst: vi.fn() },
  cohortEnrollment: { findUnique: vi.fn() },
  submission: { count: vi.fn(), create: vi.fn() },
  testCase: { count: vi.fn() },
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (work: (value: typeof tx) => Promise<unknown>) => work(tx) },
}));
const request = () =>
  new Request("http://localhost", { method: "POST", body: JSON.stringify({ code: "print(1)" }) });
describe("coding submission limits", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({ id: "learner" } as never);
    tx.assignment.findFirst.mockResolvedValue({ cohortId: "c1", dueAt: null, maxAttempts: 1 });
    tx.cohortEnrollment.findUnique.mockResolvedValue({ status: "ACTIVE" });
  });
  it("requires an active enrollment", async () => {
    tx.cohortEnrollment.findUnique.mockResolvedValue({ status: "SUSPENDED" });
    expect((await queueCoding(request(), "a1", "FINAL")).status).toBe(403);
    expect(tx.submission.create).not.toHaveBeenCalled();
  });
  it("blocks excess pending work before creating another job", async () => {
    tx.submission.count.mockResolvedValueOnce(2).mockResolvedValueOnce(0);
    expect((await queueCoding(request(), "a1", "RUN_CODE")).status).toBe(429);
    expect(tx.submission.create).not.toHaveBeenCalled();
  });
  it("enforces final attempt limits separately from visible runs", async () => {
    tx.submission.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0).mockResolvedValueOnce(1);
    expect((await queueCoding(request(), "a1", "FINAL")).status).toBe(409);
    expect(tx.submission.count).toHaveBeenLastCalledWith({
      where: { assignmentId: "a1", userId: "learner", mode: "FINAL" },
    });
    expect(tx.submission.create).not.toHaveBeenCalled();
  });
});
