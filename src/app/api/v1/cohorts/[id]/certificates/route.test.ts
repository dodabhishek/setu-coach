import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { requireRole } from "@/lib/auth/authorize";
import { loadLearnerProgress } from "@/lib/progress/load";

const tx = vi.hoisted(() => ({
  cohortEnrollment: { findUnique: vi.fn() },
  certificate: { create: vi.fn() },
}));
vi.mock("@/lib/auth/authorize", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/progress/load", () => ({ loadLearnerProgress: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (work: (client: typeof tx) => Promise<unknown>) => work(tx) },
}));
describe("certificate eligibility enforcement", () => {
  beforeEach(() => vi.resetAllMocks());
  it("does not issue a certificate below completion requirements", async () => {
    vi.mocked(requireRole).mockResolvedValue({ id: "coach" } as never);
    tx.cohortEnrollment.findUnique.mockResolvedValue({ status: "ACTIVE" });
    vi.mocked(loadLearnerProgress).mockResolvedValue({ eligible: false } as never);
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ userId: "learner" }),
      }),
      { params: Promise.resolve({ id: "cohort1" }) },
    );
    expect(response.status).toBe(409);
    expect(tx.certificate.create).not.toHaveBeenCalled();
    expect(loadLearnerProgress).toHaveBeenCalledWith("cohort1", "learner", tx);
  });
});
