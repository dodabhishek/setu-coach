import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateCatalog } from "./catalog-update";
import { requireRole } from "@/lib/auth/authorize";

vi.mock("@/lib/auth/authorize", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { course: { findUnique: vi.fn(async () => ({ id: "course1", status: "DRAFT" })) } },
}));

describe("catalog editing permissions", () => {
  beforeEach(() => vi.resetAllMocks());
  it("rejects unauthenticated changes", async () => {
    vi.mocked(requireRole).mockResolvedValue(null);
    expect(
      (
        await updateCatalog(
          new Request("http://localhost", { method: "PATCH", body: "{}" }),
          "course1",
          "course",
        )
      ).status,
    ).toBe(403);
  });
  it("requires the Super Admin to publish or archive", async () => {
    vi.mocked(requireRole).mockResolvedValue({ id: "student", role: "STUDENT" } as NonNullable<
      Awaited<ReturnType<typeof requireRole>>
    >);
    const { prisma } = await import("@/lib/prisma");
    vi.mocked(prisma.course.findUnique).mockResolvedValue({
      id: "course1",
      status: "DRAFT",
    } as Awaited<ReturnType<typeof prisma.course.findUnique>>);
    expect(
      (
        await updateCatalog(
          new Request("http://localhost", {
            method: "PATCH",
            body: JSON.stringify({ status: "PUBLISHED" }),
          }),
          "course1",
          "course",
        )
      ).status,
    ).toBe(403);
  });
});
