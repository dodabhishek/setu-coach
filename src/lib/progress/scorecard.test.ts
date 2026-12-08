import { describe, expect, it } from "vitest";
import { calculateScorecard } from "./scorecard";

describe("scorecard calculation", () => {
  it("calculates a weighted overall percentage", () => {
    expect(
      calculateScorecard({
        attendancePct: 100,
        watchPct: 80,
        quizPct: 60,
        codingPct: 40,
        weights: { attendance: 25, watch: 25, quiz: 25, coding: 25 },
      }).overallPct,
    ).toBe(70);
  });

  it("rejects weights that do not total 100", () => {
    expect(() =>
      calculateScorecard({
        attendancePct: 100,
        watchPct: 100,
        quizPct: 100,
        codingPct: 100,
        weights: { attendance: 50, watch: 25, quiz: 25, coding: 25 },
      }),
    ).toThrow("must total 100");
  });
});
