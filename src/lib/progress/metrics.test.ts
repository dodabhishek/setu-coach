import { describe, expect, it } from "vitest";
import { calculateMetrics } from "./metrics";

describe("learner metrics", () => {
  it("counts missing attendance and assignments as zero and uses the best final attempt", () => {
    expect(
      calculateMetrics({
        sessionIds: ["s1", "s2"],
        attendance: [{ sessionId: "s1", participationPct: 100 }],
        progress: [{ sessionId: "s1", completed: true }],
        assignments: [
          { id: "q1", type: "QUIZ" },
          { id: "q2", type: "QUIZ" },
        ],
        submissions: [
          { assignmentId: "q1", score: 20 },
          { assignmentId: "q1", score: 80 },
          { assignmentId: "unpublished", score: 100 },
        ],
      }),
    ).toEqual({ attendancePct: 50, watchPct: 50, quizPct: 40, codingPct: 0 });
  });
  it("returns zero with no completed sessions or published assignments", () => {
    expect(
      calculateMetrics({
        sessionIds: [],
        attendance: [],
        progress: [],
        assignments: [],
        submissions: [],
      }),
    ).toEqual({ attendancePct: 0, watchPct: 0, quizPct: 0, codingPct: 0 });
  });
});
