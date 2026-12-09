import { describe, expect, it } from "vitest";
import { notificationPreferenceSchema } from "./validation";

describe("notification preferences", () => {
  it("accepts the optional learning reminder setting", () => {
    expect(
      notificationPreferenceSchema.safeParse({ learningRemindersEnabled: false }).success,
    ).toBe(true);
  });

  it("rejects non-boolean preference values", () => {
    expect(
      notificationPreferenceSchema.safeParse({ learningRemindersEnabled: "false" }).success,
    ).toBe(false);
  });
});
