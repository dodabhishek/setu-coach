import { describe, expect, it } from "vitest";
import { scoreQuiz } from "./quiz";

describe("quiz scoring", () => {
  it("scores only server-known correct answers", () => {
    expect(
      scoreQuiz(
        [
          { id: "q1", correctIndex: 1 },
          { id: "q2", correctIndex: 0 },
        ],
        { q1: 1, q2: 2 },
      ),
    ).toEqual({ score: 50, correct: 1, total: 2 });
  });

  it("returns zero for a quiz without questions", () => {
    expect(scoreQuiz([], {})).toEqual({ score: 0, correct: 0, total: 0 });
  });
});
