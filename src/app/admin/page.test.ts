import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AdminPage from "./page";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  courseCount: vi.fn(),
  cohorts: vi.fn(),
  cohortCount: vi.fn(),
  pending: vi.fn(),
  assignments: vi.fn(),
  sessions: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    course: { count: mocks.courseCount },
    cohort: { count: mocks.cohortCount, findMany: mocks.cohorts },
    cohortEnrollment: { count: mocks.pending },
    assignment: { count: mocks.assignments },
    learningSession: { count: mocks.sessions },
  },
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ role: "SUPER_ADMIN", name: "Owner" });
  for (const count of [
    mocks.courseCount,
    mocks.cohortCount,
    mocks.pending,
    mocks.assignments,
    mocks.sessions,
  ])
    count.mockResolvedValue(0);
  mocks.cohorts.mockResolvedValue([]);
});
describe("teacher overview", () => {
  it("shows authorized management actions without an unsupported learner impersonation link", async () => {
    const html = renderToStaticMarkup(await AdminPage());
    expect(html).toContain("Create assessment");
    expect(html).toContain("Manage courses");
    expect(html).not.toContain("Learner view");
  });
  it("denies students the administrative workspace", async () => {
    mocks.user.mockResolvedValue({ role: "STUDENT", name: "Learner" });
    const html = renderToStaticMarkup(await AdminPage());
    expect(html).not.toContain("Create assessment");
    expect(html).not.toContain("Manage courses");
  });
  it("excludes archived cohorts from pending counts and includes only published learning work", async () => {
    await AdminPage();
    expect(mocks.pending.mock.calls[0][0].where.cohort).toEqual({
      status: { not: "ARCHIVED" },
      course: { status: { not: "ARCHIVED" } },
    });
    expect(mocks.assignments.mock.calls[0][0].where.cohort).toEqual({
      status: "PUBLISHED",
      course: { status: "PUBLISHED" },
    });
  });
});
