import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "./route";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  cohort: vi.fn(),
  current: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
const context = { params: Promise.resolve({ id: "cohort-1", enrollmentId: "e1" }) };
const request = (status: string) =>
  new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ status }) });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "coach", role: "COACH" });
  mocks.cohort.mockResolvedValue({ status: "PUBLISHED", capacity: 2 });
  mocks.current.mockResolvedValue({ id: "e1", status: "PENDING" });
  mocks.count.mockResolvedValue(1);
  mocks.update.mockResolvedValue({ id: "e1", status: "ACTIVE" });
  mocks.transaction.mockImplementation((work) =>
    work({
      cohort: { findUnique: mocks.cohort },
      cohortEnrollment: { findFirst: mocks.current, count: mocks.count, update: mocks.update },
      auditEvent: { create: mocks.audit },
    }),
  );
});

describe("roster authorization and capacity", () => {
  it.each([null, "STUDENT", "TA"])("denies enrollment changes for %s", async (role) => {
    mocks.user.mockResolvedValue(role ? { role } : null);
    expect((await PATCH(request("ACTIVE"), context)).status).toBe(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("checks cohort ownership of the enrollment ID", async () => {
    mocks.current.mockResolvedValue(null);
    expect((await PATCH(request("ACTIVE"), context)).status).toBe(404);
    expect(mocks.current).toHaveBeenCalledWith({ where: { id: "e1", cohortId: "cohort-1" } });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("reserves places across active/pending enrollments and excludes the current learner", async () => {
    expect((await PATCH(request("ACTIVE"), context)).status).toBe(200);
    expect(mocks.count).toHaveBeenCalledWith({
      where: { cohortId: "cohort-1", id: { not: "e1" }, status: { in: ["ACTIVE", "PENDING"] } },
    });
    expect(mocks.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "enrollment.status_changed", actorId: "coach" }),
    });
  });
  it("blocks waitlist approval when reserved capacity is full", async () => {
    mocks.current.mockResolvedValue({ id: "e1", status: "WAITLISTED" });
    mocks.count.mockResolvedValue(2);
    const res = await PATCH(request("ACTIVE"), context);
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("cohort_full");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it.each(["ARCHIVED", "WITHDRAWN"])(
    "blocks an archived cohort or terminal enrollment: %s",
    async (state) => {
      if (state === "ARCHIVED")
        mocks.cohort.mockResolvedValue({ status: "ARCHIVED", capacity: null });
      else mocks.current.mockResolvedValue({ id: "e1", status: state });
      expect((await PATCH(request("ACTIVE"), context)).status).toBe(409);
      expect(mocks.update).not.toHaveBeenCalled();
    },
  );
  it("rejects unsupported target statuses", async () => {
    expect((await PATCH(request("COMPLETED"), context)).status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
