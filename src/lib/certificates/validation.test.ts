import { describe, expect, it } from "vitest";
import { completionConfigSchema, revokeCertificateSchema } from "./validation";

describe("certificate validation", () => {
  it("accepts valid completion thresholds", () => {
    expect(
      completionConfigSchema.safeParse({
        attendancePct: 80,
        watchPct: 80,
        quizPct: 60,
        codingPct: 60,
      }).success,
    ).toBe(true);
  });

  it("requires a revocation reason", () => {
    expect(revokeCertificateSchema.safeParse({ reason: "" }).success).toBe(false);
  });
});
