import { afterEach, describe, expect, it, vi } from "vitest";
import { requiresMfa } from "./mfa";

afterEach(() => vi.unstubAllEnvs());

describe("MFA environment policy", () => {
  it.each(["production", "test"])("cannot bypass staff MFA in %s", (environment) => {
    vi.stubEnv("NODE_ENV", environment);
    vi.stubEnv("DISABLE_MFA_FOR_TESTING", "true");
    expect(requiresMfa({ role: "SUPER_ADMIN", mfaEnabled: false })).toBe(true);
    expect(requiresMfa({ role: "STUDENT", mfaEnabled: true })).toBe(true);
  });

  it("allows an explicit development bypass", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DISABLE_MFA_FOR_TESTING", "true");
    expect(requiresMfa({ role: "SUPER_ADMIN", mfaEnabled: false })).toBe(false);
  });

  it("requires MFA for staff without the development bypass", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DISABLE_MFA_FOR_TESTING", "false");
    expect(requiresMfa({ role: "SUPER_ADMIN", mfaEnabled: false })).toBe(true);
    expect(requiresMfa({ role: "STUDENT", mfaEnabled: false })).toBe(false);
  });
});
