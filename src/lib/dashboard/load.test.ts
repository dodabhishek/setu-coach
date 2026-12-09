import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadStudentDashboard, learnerDate } from "./load";

const db = vi.hoisted(() => ({
  enrollments: vi.fn(),
  session: vi.fn(),
  assignments: vi.fn(),
  progress: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    cohortEnrollment: { findMany: db.enrollments },
    learningSession: { findFirst: db.session },
    assignment: { findMany: db.assignments },
  },
}));
vi.mock("@/lib/progress/load", () => ({ loadLearnerProgress: db.progress }));

const enrollment = (cohortId: string, status = "ACTIVE") => ({
  id: `enrollment-${cohortId}`,
  cohortId,
  status,
  cohort: { name: cohortId },
});
beforeEach(() => {
  vi.resetAllMocks();
  db.enrollments.mockResolvedValue([]);
  db.session.mockResolvedValue(null);
  db.assignments.mockResolvedValue([]);
  db.progress.mockResolvedValue(null);
});

describe("student dashboard access and data", () => {
  it("scopes the catalog to the current user and published courses/cohorts", async () => {
    await loadStudentDashboard("student-a");
    expect(db.enrollments.mock.calls[0][0].where).toEqual({
      userId: "student-a",
      cohort: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
    });
    expect(db.session).not.toHaveBeenCalled();
    expect(db.progress).not.toHaveBeenCalled();
  });

  it("rejects a foreign selection without querying that cohort's learning content", async () => {
    db.enrollments.mockResolvedValue([enrollment("owned")]);
    const result = await loadStudentDashboard("student-a", "foreign");
    expect(result.selected).toBeUndefined();
    expect(db.session).not.toHaveBeenCalled();
    expect(db.assignments).not.toHaveBeenCalled();
    expect(db.progress).not.toHaveBeenCalled();
  });

  it.each(["PENDING", "WAITLISTED", "SUSPENDED", "WITHDRAWN", "COMPLETED"])(
    "locks content for %s enrollment",
    async (status) => {
      db.enrollments.mockResolvedValue([enrollment("owned", status)]);
      const result = await loadStudentDashboard("student-a", "owned");
      expect(result.selected?.status).toBe(status);
      expect(result.assignments).toEqual([]);
      expect(result.nextSession).toBeNull();
      expect(result.report).toBeNull();
      expect(db.assignments).not.toHaveBeenCalled();
      expect(db.progress).not.toHaveBeenCalled();
    },
  );

  it("prefers an active enrollment when a newer pending enrollment exists", async () => {
    db.enrollments.mockResolvedValue([enrollment("pending", "PENDING"), enrollment("active")]);
    expect((await loadStudentDashboard("student-a")).selected?.cohortId).toBe("active");
    expect(db.progress).toHaveBeenCalledWith("active", "student-a");
  });

  it("uses the selected owned cohort and current learner for assignments and progress", async () => {
    db.enrollments.mockResolvedValue([enrollment("first"), enrollment("second")]);
    const report = { metrics: { attendancePct: 50 }, scorecard: { overallPct: 35 } };
    db.progress.mockResolvedValue(report);
    const result = await loadStudentDashboard("student-a", "second");
    expect(result.report).toBe(report);
    expect(db.progress).toHaveBeenCalledWith("second", "student-a");
    const query = db.assignments.mock.calls[0][0];
    expect(query.where).toEqual({ cohortId: "second", status: "PUBLISHED" });
    expect(query.select.submissions.where).toEqual({ userId: "student-a", mode: "FINAL" });
    expect(query.orderBy[0]).toEqual({ dueAt: { sort: "asc", nulls: "last" } });
  });

  it("includes an already-started live class and excludes ended, cancelled, completed and draft sessions", async () => {
    const now = new Date("2026-12-09T12:00:00Z");
    db.enrollments.mockResolvedValue([enrollment("active")]);
    await loadStudentDashboard("student-a", undefined, now);
    expect(db.session.mock.calls[0][0].where).toEqual({
      cohortId: "active",
      endsAt: { gt: now },
      OR: [
        { status: "LIVE", startsAt: { lte: now } },
        { status: "SCHEDULED", startsAt: { gte: now } },
      ],
    });
    expect(db.session.mock.calls[0][0].select).not.toHaveProperty("meetUrl");
  });

  it("surfaces database failure rather than returning fabricated sample data", async () => {
    db.enrollments.mockRejectedValue(new Error("database unavailable"));
    await expect(loadStudentDashboard("student-a")).rejects.toThrow("database unavailable");
  });
});

describe("learner date formatting", () => {
  it("uses learner timezone across date boundaries", () => {
    const instant = new Date("2026-12-09T23:30:00Z");
    expect(learnerDate(instant, "Asia/Kolkata")).toContain("10 Dec 2026");
    expect(learnerDate(instant, "America/New_York")).toContain("9 Dec 2026");
  });
  it("handles historical invalid profile timezone values", () => {
    expect(learnerDate(new Date("2026-12-09T23:30:00Z"), "invalid")).toContain("9 Dec 2026");
  });
});
