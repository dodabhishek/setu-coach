import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "./route";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/auth/authorize", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { assignment: { findUnique: vi.fn() }, $transaction: vi.fn() },
}));
const context = { params: Promise.resolve({ id: "assignment1" }) };
describe("assignment editing", () => {
  beforeEach(() => vi.resetAllMocks());
  it("rejects unauthorized edits before loading content", async () => {
    vi.mocked(requireRole).mockResolvedValue(null);
    const response = await PATCH(
      new Request("http://localhost", { method: "PATCH", body: "{}" }),
      context,
    );
    expect(response.status).toBe(403);
    expect(prisma.assignment.findUnique).not.toHaveBeenCalled();
  });
  it("locks published assignments before any content replacement", async () => {
    vi.mocked(requireRole).mockResolvedValue({ id: "coach" } as NonNullable<
      Awaited<ReturnType<typeof requireRole>>
    >);
    vi.mocked(prisma.assignment.findUnique).mockResolvedValue({
      id: "assignment1",
      status: "PUBLISHED",
    } as NonNullable<Awaited<ReturnType<typeof prisma.assignment.findUnique>>>);
    const response = await PATCH(
      new Request("http://localhost", { method: "PATCH", body: "{}" }),
      context,
    );
    expect(response.status).toBe(409);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
