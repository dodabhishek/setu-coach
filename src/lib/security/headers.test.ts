import { describe, expect, it } from "vitest";
import { applySecurityHeaders } from "./headers";

describe("security headers", () => {
  it("sets browser hardening headers", () => {
    const response = applySecurityHeaders(new Response(), true);
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    expect(response.headers.get("Strict-Transport-Security")).toContain("max-age");
    expect(response.headers.get("Content-Security-Policy")).toContain("script-src 'self'");
  });

  it("allows framework scripts with a request-scoped nonce", () => {
    const response = applySecurityHeaders(new Response(), true, "test-nonce");
    expect(response.headers.get("Content-Security-Policy")).toContain("'nonce-test-nonce'");
    expect(response.headers.get("Content-Security-Policy")).toContain("'strict-dynamic'");
  });
});
