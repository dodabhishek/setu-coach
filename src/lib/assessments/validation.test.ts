import { describe, expect, it } from "vitest";
import { quizAuthoringSchema, quizSubmissionSchema } from "./validation";

describe("quiz validation", () => {
  it("rejects an answer key outside the options", () => {
    expect(
      quizAuthoringSchema.safeParse({
        cohortId: "cohort_1",
        title: "Quiz",
        questions: [{ prompt: "Q", options: ["A", "B"], correctIndex: 2, sortOrder: 0 }],
      }).success,
    ).toBe(false);
  });

  it("accepts a submission map", () => {
    expect(quizSubmissionSchema.safeParse({ answers: { q1: 1 } }).success).toBe(true);
  });
});
