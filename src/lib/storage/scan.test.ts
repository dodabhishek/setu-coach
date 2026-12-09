import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { S3Client } from "@aws-sdk/client-s3";
import { scanAndPromote } from "./assets";
describe("asset quarantine", () => {
  beforeEach(() => {
    vi.stubEnv("AWS_REGION", "ap-south-1");
    vi.stubEnv("ASSET_BUCKET", "private-test");
    vi.stubEnv("ASSET_SCANNER_URL", "https://scanner.example");
    vi.stubEnv("ASSET_SCANNER_TOKEN", "secret");
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("never copies a file rejected by the scanner", async () => {
    const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({
      ContentLength: 100,
      ContentType: "application/pdf",
      ETag: '"tag1"',
    } as never);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ clean: false }))),
    );
    await expect(
      scanAndPromote("quarantine/test", "ready/test", "application/pdf", 100),
    ).rejects.toThrow("not verified");
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("does not promote a different object than the one scanned", async () => {
    const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({
      ContentLength: 100,
      ContentType: "application/pdf",
      ETag: '"tag1"',
    } as never);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ clean: true, etag: '"other"', mimeType: "application/pdf" }),
          ),
      ),
    );
    await expect(
      scanAndPromote("quarantine/test", "ready/test", "application/pdf", 100),
    ).rejects.toThrow("not verified");
    expect(send).toHaveBeenCalledTimes(1);
  });
});
