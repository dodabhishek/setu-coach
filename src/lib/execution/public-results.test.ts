import { describe, expect, it } from "vitest";
import { visibleResults } from "./public-results";
describe("learner execution results", () => {
  it("never includes hidden test output or identifiers", () => {
    const results = visibleResults(
      [
        { testCaseId: "visible", passed: true, actual: "ok", error: null, completedAt: new Date() },
        {
          testCaseId: "hidden",
          passed: false,
          actual: "secret",
          error: "private",
          completedAt: new Date(),
        },
      ],
      new Set(["visible"]),
    );
    expect(results).toHaveLength(1);
    expect(JSON.stringify(results)).not.toMatch(/hidden|secret|private/);
  });
});
