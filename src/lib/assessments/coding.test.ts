import { describe, expect, it } from "vitest";
import { buildExecutionRequest, MAX_CODE_LENGTH, SUPPORTED_LANGUAGE } from "./coding";

describe("coding execution boundary", () => {
  it("builds a Python-only worker request without executing code", () => {
    expect(
      buildExecutionRequest("print('hello')", [{ input: "", expected: "hello" }]),
    ).toMatchObject({ language: SUPPORTED_LANGUAGE });
  });

  it("rejects oversized source code", () => {
    expect(() => buildExecutionRequest("x".repeat(MAX_CODE_LENGTH + 1), [])).toThrow(
      "maximum size",
    );
  });
});
