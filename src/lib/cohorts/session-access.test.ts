import { describe, expect, it } from "vitest";
import { canViewSession, safeMeetingUrl } from "./session-access";

describe("learner session access", () => {
  it("requires active enrollment and hides draft sessions", () => {
    expect(canViewSession("SCHEDULED", "ACTIVE")).toBe(true);
    expect(canViewSession("COMPLETED", "ACTIVE")).toBe(true);
    expect(canViewSession("DRAFT", "ACTIVE")).toBe(false);
    expect(canViewSession("LIVE", "SUSPENDED")).toBe(false);
    expect(canViewSession("SCHEDULED", undefined)).toBe(false);
  });
  it("only renders web meeting links", () => {
    expect(safeMeetingUrl("https://meet.google.com/abc")).toBe("https://meet.google.com/abc");
    expect(safeMeetingUrl("javascript:alert(1)")).toBeNull();
    expect(safeMeetingUrl("broken")).toBeNull();
  });
});
