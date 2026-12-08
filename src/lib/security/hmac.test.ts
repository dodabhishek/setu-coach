import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyHmacSha256 } from "./hmac";

describe("verifyHmacSha256", () => {
  it("accepts a valid provider signature", () => {
    const body = JSON.stringify({ event: "enrollment.created" });
    const signature = createHmac("sha256", "secret").update(body).digest("hex");
    expect(verifyHmacSha256(body, signature, "secret")).toBe(true);
  });

  it("rejects tampered payloads", () => {
    const signature = createHmac("sha256", "secret").update("original").digest("hex");
    expect(verifyHmacSha256("tampered", signature, "secret")).toBe(false);
  });
});
