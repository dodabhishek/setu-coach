import { describe, expect, it } from "vitest";
import { AttendanceStatus } from "@prisma/client";
import { reconcileParticipants } from "./reconcile";

const start = new Date("2026-01-01T10:00:00Z");
const end = new Date("2026-01-01T11:00:00Z");

describe("attendance reconciliation", () => {
  it("merges duplicate participation intervals and calculates status", () => {
    const result = reconcileParticipants(
      [
        { email: "Learner@example.com", joinedAt: start, leftAt: new Date("2026-01-01T10:30:00Z") },
        { email: "learner@example.com", joinedAt: new Date("2026-01-01T10:25:00Z"), leftAt: end },
      ],
      start,
      end,
    );

    expect(result.matched).toEqual([
      { email: "learner@example.com", status: AttendanceStatus.PRESENT, participationPct: 100 },
    ]);
  });

  it("clamps participation to the session window and reports missing email", () => {
    const result = reconcileParticipants(
      [
        {
          email: "learner@example.com",
          joinedAt: new Date("2025-12-31T09:00:00Z"),
          leftAt: new Date("2026-01-01T10:10:00Z"),
        },
        { joinedAt: start, leftAt: end },
      ],
      start,
      end,
    );

    expect(result.matched[0].participationPct).toBe(16.67);
    expect(result.matched[0].status).toBe(AttendanceStatus.ABSENT);
    expect(result.unmatched).toContain("missing-email");
  });

  it("rejects an invalid session window", () => {
    expect(() => reconcileParticipants([], end, start)).toThrow(
      "Session duration must be positive",
    );
  });
});
