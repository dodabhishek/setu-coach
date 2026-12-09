import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/auth/authorize", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: vi.fn() } }));
const context = { params: Promise.resolve({ id: "review-1" }) };
describe("grade review resolution", () => {
  beforeEach(() => vi.resetAllMocks());
  it("requires a grade-finalizing role", async () => {
    vi.mocked(requireRole).mockResolvedValue(null);
    const response = await POST(
      new Request("http://localhost", { method: "POST", body: "{}" }),
      context,
    );
    expect(response.status).toBe(403);
    expect(requireRole).toHaveBeenCalledWith(["SUPER_ADMIN", "COACH"]);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it("rejects scores outside the grade range", async () => {
    vi.mocked(requireRole).mockResolvedValue({ id: "coach" } as NonNullable<
      Awaited<ReturnType<typeof requireRole>>
    >);
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ resolution: "Reviewed this submission.", score: 101 }),
      }),
      context,
    );
    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
