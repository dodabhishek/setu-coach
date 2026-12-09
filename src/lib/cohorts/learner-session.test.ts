import { describe, expect, it } from "vitest";
import { applyWatchDelta } from "./learner-session";
import { calculateMetrics } from "@/lib/progress/metrics";

const now = new Date("2026-12-10T12:00:00Z");
describe("recording watch progress", () => {
  it("counts actual bounded increments and completes at 90%", () => {
    expect(applyWatchDelta(null, 15, 20, now)).toEqual({
      watchedSecs: 10,
      durationSec: 20,
      completed: false,
      accepted: 10,
    });
    const next = applyWatchDelta(
      { watchedSecs: 10, updatedAt: new Date("2026-12-10T11:59:52Z") },
      8,
      20,
      now,
    );
    expect(next).toEqual({ watchedSecs: 18, durationSec: 20, completed: true, accepted: 8 });
    expect(
      calculateMetrics({
        sessionIds: ["s"],
        attendance: [],
        progress: [{ sessionId: "s", completed: next.completed }],
        assignments: [],
        submissions: [],
      }).watchPct,
    ).toBe(100);
  });
  it("does not accept rapid repeated increments or exceed duration", () => {
    expect(applyWatchDelta({ watchedSecs: 5, updatedAt: now }, 15, 20, now).accepted).toBe(0);
    expect(
      applyWatchDelta({ watchedSecs: 19, updatedAt: new Date(0) }, 15, 20, now).watchedSecs,
    ).toBe(20);
  });
});
