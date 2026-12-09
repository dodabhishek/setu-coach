import { describe, expect, it } from "vitest";
import { canTransitionSession } from "./session-lifecycle";

describe("session lifecycle", () => {
  it("allows scheduled classes to go live, complete, or cancel", () => {
    for (const status of ["LIVE", "COMPLETED", "CANCELLED"] as const)
      expect(canTransitionSession("SCHEDULED", status)).toBe(true);
    expect(canTransitionSession("DRAFT", "COMPLETED")).toBe(false);
    expect(canTransitionSession("COMPLETED", "LIVE")).toBe(false);
    expect(canTransitionSession("CANCELLED", "SCHEDULED")).toBe(true);
  });
});
