import { describe, expect, it } from "vitest";
import { canChangeEnrollment, hasEnrollmentCapacity } from "./transitions";

describe("enrollment management", () => {
  it("allows approval, suspension, and reinstatement while preserving terminal states", () => {
    expect(canChangeEnrollment("PENDING", "ACTIVE")).toBe(true);
    expect(canChangeEnrollment("ACTIVE", "SUSPENDED")).toBe(true);
    expect(canChangeEnrollment("SUSPENDED", "ACTIVE")).toBe(true);
    expect(canChangeEnrollment("COMPLETED", "ACTIVE")).toBe(false);
    expect(canChangeEnrollment("WITHDRAWN", "ACTIVE")).toBe(false);
    expect(canChangeEnrollment("ACTIVE", "ACTIVE")).toBe(false);
  });
  it("reserves room for pending learners and handles unlimited cohorts", () => {
    expect(hasEnrollmentCapacity(2, 2)).toBe(false);
    expect(hasEnrollmentCapacity(2, 1)).toBe(true);
    expect(hasEnrollmentCapacity(null, 10000)).toBe(true);
  });
});
