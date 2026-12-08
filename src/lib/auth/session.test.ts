import { describe, expect, it } from "vitest";
import { createSessionToken, hashSessionToken, sessionCookieOptions } from "./session";

describe("session security", () => {
  it("creates a random token and stores only its hash", () => {
    const first = createSessionToken();
    const second = createSessionToken();

    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).toBe(hashSessionToken(first.token));
    expect(first.tokenHash).not.toContain(first.token);
  });

  it("uses an httpOnly cookie with a bounded lifetime", () => {
    expect(sessionCookieOptions()).toMatchObject({ httpOnly: true, path: "/" });
    expect(sessionCookieOptions().maxAge).toBe(604800);
  });
});
