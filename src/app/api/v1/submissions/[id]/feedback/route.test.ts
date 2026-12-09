import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/auth/authorize", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { submission: { findUnique: vi.fn() }, $transaction: vi.fn() },
}));

describe("feedback API", () => {
  beforeEach(() => vi.resetAllMocks());
  const context = { params: Promise.resolve({ id: "submission-1" }) };
  it("rejects unauthorized requests before reading a submission", async () => {
    vi.mocked(requireRole).mockResolvedValue(null);
    const response = await POST(
      new Request("http://localhost", { method: "POST", body: "{}" }),
      context,
    );
    expect(response.status).toBe(403);
    expect(prisma.submission.findUnique).not.toHaveBeenCalled();
  });
  it("rejects empty feedback without writing to the database", async () => {
    vi.mocked(requireRole).mockResolvedValue({ id: "coach-1" } as NonNullable<
      Awaited<ReturnType<typeof requireRole>>
    >);
    const response = await POST(
      new Request("http://localhost", { method: "POST", body: JSON.stringify({ body: "   " }) }),
      context,
    );
    expect(response.status).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it("does not create feedback for a missing submission", async () => {
    vi.mocked(requireRole).mockResolvedValue({ id: "coach-1" } as NonNullable<
      Awaited<ReturnType<typeof requireRole>>
    >);
    vi.mocked(prisma.submission.findUnique).mockResolvedValue(null);
    const response = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ body: "Try checking the loop." }),
      }),
      context,
    );
    expect(response.status).toBe(404);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
