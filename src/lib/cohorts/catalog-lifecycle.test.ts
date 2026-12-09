import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateCatalog } from "./catalog-update";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  current: vi.fn(),
  parent: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
  count: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    course: { findUnique: mocks.current },
    cohort: { findUnique: mocks.current },
    $transaction: mocks.transaction,
  },
}));
const request = (payload: object) =>
  new Request("http://localhost", { method: "PATCH", body: JSON.stringify(payload) });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "admin", role: "SUPER_ADMIN" });
  mocks.current.mockResolvedValue({ id: "cohort", courseId: "parent", status: "DRAFT" });
  mocks.parent.mockResolvedValue({ status: "PUBLISHED" });
  mocks.update.mockResolvedValue({ count: 1 });
  mocks.count.mockResolvedValue(3);
  mocks.transaction.mockImplementation((work) =>
    work({
      course: { findUnique: mocks.parent, updateMany: mocks.update },
      cohort: { updateMany: mocks.update },
      cohortEnrollment: { count: mocks.count },
      auditEvent: { create: mocks.audit },
    }),
  );
});

describe("catalog publication and capacity", () => {
  it.each(["STUDENT", "TA", "COACH"])("denies publication for %s", async (role) => {
    mocks.user.mockResolvedValue({ id: "actor", role });
    expect((await updateCatalog(request({ status: "PUBLISHED" }), "cohort", "cohort")).status).toBe(
      403,
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it.each(["DRAFT", "ARCHIVED", "IN_REVIEW"])(
    "requires parent course publication, not %s",
    async (status) => {
      mocks.parent.mockResolvedValue({ status });
      const res = await updateCatalog(request({ status: "PUBLISHED" }), "cohort", "cohort");
      expect(res.status).toBe(409);
      expect((await res.json()).error).toBe("course_not_published");
      expect(mocks.update).not.toHaveBeenCalled();
    },
  );
  it("publishes a cohort under a published course and records the actor", async () => {
    expect((await updateCatalog(request({ status: "PUBLISHED" }), "cohort", "cohort")).status).toBe(
      200,
    );
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "cohort", status: "DRAFT" },
      data: { status: "PUBLISHED" },
    });
    expect(mocks.audit).toHaveBeenCalled();
  });
  it("prevents shrinking capacity below reserved places", async () => {
    const res = await updateCatalog(
      request({
        name: "Lab cohort",
        startDate: "2026-12-10T10:00Z",
        endDate: "2027-01-10T10:00Z",
        capacity: 2,
      }),
      "cohort",
      "cohort",
    );
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("capacity_below_enrollment");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("restores archived catalog entries only as drafts", async () => {
    mocks.current.mockResolvedValue({ status: "ARCHIVED" });
    expect((await updateCatalog(request({ status: "PUBLISHED" }), "course", "course")).status).toBe(
      409,
    );
    expect((await updateCatalog(request({ status: "DRAFT" }), "course", "course")).status).toBe(
      200,
    );
  });
  it("rejects stale lifecycle writes", async () => {
    mocks.update.mockResolvedValue({ count: 0 });
    expect((await updateCatalog(request({ status: "PUBLISHED" }), "cohort", "cohort")).status).toBe(
      409,
    );
    expect(mocks.audit).not.toHaveBeenCalled();
  });
});
