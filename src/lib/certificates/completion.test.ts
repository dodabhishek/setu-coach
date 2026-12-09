import { describe, expect, it } from "vitest";
import { evaluateCompletion } from "./completion";

describe("completion eligibility", () => {
  it("requires every configured threshold", () => {
    expect(
      evaluateCompletion(
        { attendancePct: 90, watchPct: 90, quizPct: 70, codingPct: 60 },
        { attendancePct: 80, watchPct: 80, quizPct: 60, codingPct: 60 },
      ).eligible,
    ).toBe(true);
  });

  it("returns failing criteria for staff review", () => {
    expect(
      evaluateCompletion(
        { attendancePct: 90, watchPct: 50, quizPct: 70, codingPct: 60 },
        { attendancePct: 80, watchPct: 80, quizPct: 60, codingPct: 60 },
      ).checks.watch,
    ).toBe(false);
  });
});
