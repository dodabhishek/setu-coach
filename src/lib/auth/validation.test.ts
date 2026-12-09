import { describe, expect, it } from "vitest";
import { loginSchema, profileSchema } from "./validation";

describe("auth request validation", () => {
  it("accepts a valid login", () => {
    expect(loginSchema.parse({ email: "learner@example.com", password: "secret" })).toEqual({
      email: "learner@example.com",
      password: "secret",
    });
  });

  it("rejects malformed login input", () => {
    expect(loginSchema.safeParse({ email: "not-an-email", password: "" }).success).toBe(false);
  });

  it("limits profile updates to onboarding fields", () => {
    expect(profileSchema.safeParse({ name: "Learner", timezone: "Asia/Kolkata" }).success).toBe(
      true,
    );
    expect(profileSchema.safeParse({ name: "", timezone: "Asia/Kolkata" }).success).toBe(false);
    expect(profileSchema.safeParse({ name: "Learner", timezone: "Made/Up" }).success).toBe(false);
  });
});
