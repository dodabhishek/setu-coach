import { describe, expect, it } from "vitest";
import { redactLogFields } from "./logger";

describe("structured logger", () => {
  it("redacts credentials and source code", () => {
    expect(
      redactLogFields({ password: "secret", sourceCode: "print(1)", requestId: "req_1" }),
    ).toEqual({
      password: "[REDACTED]",
      sourceCode: "[REDACTED]",
      requestId: "req_1",
    });
  });
});
