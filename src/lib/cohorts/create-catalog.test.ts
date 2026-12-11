import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { createCatalog } from "./create-catalog";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  createCourse: vi.fn(),
  parent: vi.fn(),
  createCohort: vi.fn(),
  audit: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
const course = { title: "Python lab", slug: "python-lab", description: "Practice together" };
const cohort = {
  courseId: "course-1",
  name: "Winter cohort",
  startDate: "2026-12-10T10:00:00Z",
  endDate: "2027-02-10T10:00:00Z",
  capacity: 20,
};
const request = (body: unknown) =>
  new Request("http://localhost", { method: "POST", body: JSON.stringify(body) });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "admin-1", role: "SUPER_ADMIN" });
  mocks.createCourse.mockResolvedValue({ id: "course-1", ...course, status: "DRAFT" });
  mocks.parent.mockResolvedValue({ id: "course-1", status: "PUBLISHED" });
  mocks.createCohort.mockResolvedValue({ id: "cohort-1", ...cohort, status: "DRAFT" });
  mocks.transaction.mockImplementation((work) =>
    work({
      course: { create: mocks.createCourse, findUnique: mocks.parent },
      cohort: { create: mocks.createCohort },
      auditEvent: { create: mocks.audit },
    }),
  );
});

describe("catalog creation", () => {
  it.each([null, "STUDENT"])(
    "rejects unauthorized role %s before database writes",
    async (role) => {
      mocks.user.mockResolvedValue(role ? { role } : null);
      expect((await createCatalog(request(course), "course")).status).toBe(403);
      expect((await createCatalog(request(cohort), "cohort")).status).toBe(403);
      expect(mocks.transaction).not.toHaveBeenCalled();
    },
  );
  it("allows the Super Admin to create an audited draft", async () => {
    const role = "SUPER_ADMIN";
    mocks.user.mockResolvedValue({ id: "actor", role });
    const res = await createCatalog(request({ ...course, status: "PUBLISHED" }), "course");
    expect(res.status).toBe(201);
    expect((await res.json()).course.status).toBe("DRAFT");
    expect(mocks.createCourse).toHaveBeenCalledWith({ data: course });
    expect(mocks.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "actor",
        action: "course.created",
        entityId: "course-1",
      }),
    });
  });
  it("creates a cohort with stored dates and an audit record", async () => {
    expect((await createCatalog(request(cohort), "cohort")).status).toBe(201);
    expect(mocks.createCohort).toHaveBeenCalledWith({
      data: { ...cohort, startDate: new Date(cohort.startDate), endDate: new Date(cohort.endDate) },
    });
    expect(mocks.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "cohort.created" }),
    });
  });
  it.each([null, { status: "ARCHIVED" }])(
    "rejects an unavailable parent course: %j",
    async (parent) => {
      mocks.parent.mockResolvedValue(parent);
      expect((await createCatalog(request(cohort), "cohort")).status).toBe(404);
      expect(mocks.createCohort).not.toHaveBeenCalled();
    },
  );
  it("validates dates, capacity and slug before a transaction", async () => {
    expect((await createCatalog(request({ ...course, slug: "Bad Slug" }), "course")).status).toBe(
      400,
    );
    expect(
      (await createCatalog(request({ ...cohort, endDate: cohort.startDate }), "cohort")).status,
    ).toBe(400);
    expect((await createCatalog(request({ ...cohort, capacity: 0 }), "cohort")).status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("handles malformed JSON", async () => {
    expect(
      (
        await createCatalog(
          new Request("http://localhost", { method: "POST", body: "{" }),
          "course",
        )
      ).status,
    ).toBe(400);
  });
  it("returns a conflict for a concurrent duplicate slug", async () => {
    mocks.createCourse.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("duplicate", { code: "P2002", clientVersion: "6" }),
    );
    const res = await createCatalog(request(course), "course");
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("course_slug_exists");
    expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("returns a retryable failure for a database outage", async () => {
    mocks.transaction.mockRejectedValue(new Error("database unavailable"));
    expect((await createCatalog(request(course), "course")).status).toBe(503);
  });
});
