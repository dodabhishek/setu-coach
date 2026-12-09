import { describe, expect, it } from "vitest";
import { enrollmentPayloadSchema, productMappingSchema } from "./validation";

describe("enrollment validation", () => {
  it("requires a paid event and valid learner identity", () => {
    expect(
      enrollmentPayloadSchema.safeParse({
        email: "learner@example.com",
        name: "Learner",
        productId: "batch-1",
        paymentStatus: "PAID",
      }).success,
    ).toBe(true);
    expect(
      enrollmentPayloadSchema.safeParse({
        email: "learner@example.com",
        name: "Learner",
        productId: "batch-1",
        paymentStatus: "PENDING",
      }).success,
    ).toBe(false);
  });

  it("validates product mappings", () => {
    expect(
      productMappingSchema.safeParse({
        provider: "payment",
        productId: "batch-1",
        cohortId: "cohort_1",
      }).success,
    ).toBe(true);
  });
});
