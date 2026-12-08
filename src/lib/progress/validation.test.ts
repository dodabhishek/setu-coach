import { describe, expect, it } from "vitest";
import { scorecardConfigSchema } from "./validation";

describe("scorecard configuration", () => {
  it("accepts weights totaling 100", () => {
    expect(
      scorecardConfigSchema.safeParse({
        attendanceWeight: 30,
        watchWeight: 30,
        quizWeight: 20,
        codingWeight: 20,
      }).success,
    ).toBe(true);
  });

  it("rejects invalid totals", () => {
    expect(
      scorecardConfigSchema.safeParse({
        attendanceWeight: 30,
        watchWeight: 30,
        quizWeight: 30,
        codingWeight: 30,
      }).success,
    ).toBe(false);
  });
});
