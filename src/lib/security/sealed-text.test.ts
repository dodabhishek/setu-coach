import { afterEach, describe, expect, it, vi } from "vitest";
import { sealText, unsealText } from "./sealed-text";
describe("sealed recovery email", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("encrypts token-bearing text with a fresh nonce", () => {
    vi.stubEnv("AUTH_SECRET", "a-test-secret-at-least-32-characters");
    const one = sealText("secret-reset-token");
    const two = sealText("secret-reset-token");
    expect(one).not.toContain("secret-reset-token");
    expect(one).not.toBe(two);
    expect(unsealText(one)).toBe("secret-reset-token");
  });
  it("rejects a changed encryption key", () => {
    vi.stubEnv("AUTH_SECRET", "a-test-secret-at-least-32-characters");
    const text = sealText("token");
    vi.stubEnv("AUTH_SECRET", "another-secret-at-least-32-characters");
    expect(() => unsealText(text)).toThrow();
  });
});
