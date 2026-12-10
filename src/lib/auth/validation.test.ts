import { describe, expect, it } from "vitest";
import { changePasswordSchema, loginSchema, profileSchema, signupSchema } from "./validation";

describe("auth request validation", () => {
  it("requires matching signup password confirmation", () => {
    expect(
      signupSchema.safeParse({
        name: "Learner",
        email: "learner@example.com",
        password: "correct horse battery staple",
        confirmPassword: "correct horse battery staple",
      }).success,
    ).toBe(true);
    expect(
      signupSchema.safeParse({
        name: "Learner",
        email: "learner@example.com",
        password: "correct horse battery staple",
        confirmPassword: "different password",
      }).success,
    ).toBe(false);
  });

  it("validates current and replacement passwords for password changes", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "current password",
        password: "correct horse battery staple",
        confirmPassword: "correct horse battery staple",
      }).success,
    ).toBe(true);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "current password",
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
  });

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
