import { describe, expect, it } from "vitest";
import { codingAuthoringSchema, runCodeSchema } from "./coding-validation";

describe("coding assignment validation", () => {
  it("only accepts Python assignments", () => {
    expect(
      codingAuthoringSchema.safeParse({
        cohortId: "cohort_1",
        title: "Loops",
        statementMd: "Write a loop.",
        starterCode: "",
        language: "javascript",
        testCases: [{ input: "1", expected: "1", sortOrder: 0 }],
      }).success,
    ).toBe(false);
  });

  it("rejects empty run requests", () => {
    expect(runCodeSchema.safeParse({ code: "" }).success).toBe(false);
  });
});
