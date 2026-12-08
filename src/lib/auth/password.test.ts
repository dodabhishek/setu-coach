import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password security", () => {
  it("hashes and verifies a valid password without storing plaintext", () => {
    const password = "correct horse battery staple";
    const encoded = hashPassword(password);

    expect(encoded).not.toContain(password);
    expect(verifyPassword(password, encoded)).toBe(true);
    expect(verifyPassword("wrong password", encoded)).toBe(false);
  });

  it("rejects malformed hashes", () => {
    expect(verifyPassword("password", "not-a-valid-hash")).toBe(false);
  });
});
