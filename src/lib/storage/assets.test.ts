import { describe, expect, it } from "vitest";
import { assetSchema } from "./assets";
describe("private upload limits", () => {
  it("rejects active browser content and oversized documents", () => {
    expect(
      assetSchema.safeParse({ name: "page.html", mimeType: "text/html", byteSize: 10 }).success,
    ).toBe(false);
    expect(
      assetSchema.safeParse({
        name: "large.pdf",
        mimeType: "application/pdf",
        byteSize: 21_000_000,
      }).success,
    ).toBe(false);
  });
  it("requires recording duration and bounds file size", () => {
    expect(
      assetSchema.safeParse({ name: "class.mp4", mimeType: "video/mp4", byteSize: 100 }).success,
    ).toBe(false);
    expect(
      assetSchema.safeParse({
        name: "class.mp4",
        mimeType: "video/mp4",
        byteSize: 100,
        durationSec: 3600,
      }).success,
    ).toBe(true);
    expect(
      assetSchema.safeParse({
        name: "class.mp4",
        mimeType: "video/mp4",
        byteSize: 3_000_000_000,
        durationSec: 3600,
      }).success,
    ).toBe(false);
  });
});
