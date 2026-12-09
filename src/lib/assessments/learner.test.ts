import { describe, expect, it, vi } from "vitest";
import { assessmentState, loadLearnerAssessments } from "./learner";
const findMany = vi.hoisted(() => vi.fn().mockResolvedValue([]));
vi.mock("@/lib/prisma", () => ({ prisma: { assignment: { findMany } } }));
describe("learner assessment discovery", () => {
  it("requires published parents and an active enrollment owned by the learner", async () => {
    await loadLearnerAssessments("student");
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "PUBLISHED",
          cohort: {
            status: "PUBLISHED",
            course: { status: "PUBLISHED" },
            enrollments: { some: { userId: "student", status: "ACTIVE" } },
          },
        },
      }),
    );
    const query = findMany.mock.calls[0][0];
    expect(query.select.submissions.where).toEqual({ userId: "student", mode: "FINAL" });
    expect(query.select._count.select.submissions.where).toEqual({
      userId: "student",
      mode: "FINAL",
    });
    expect(query.select.quiz).toBeUndefined();
  });
  it.each([
    [null, null, 0, "To do"],
    [null, null, 2, "Submitted"],
    [null, 2, 2, "Attempts used"],
    [new Date("2026-01-01"), 3, 0, "Closed"],
    [new Date("2026-01-02"), 3, 0, "To do"],
  ] as const)(
    "derives state from deadline %s, limit %s and attempts %s",
    (due, limit, attempts, state) => {
      expect(assessmentState(due, limit, attempts, new Date("2026-01-01"))).toBe(state);
    },
  );
});
