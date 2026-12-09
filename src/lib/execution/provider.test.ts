import { describe, expect, it, vi } from "vitest";
import { createJudge0Provider } from "./provider";

describe("Judge0 execution provider", () => {
  it("submits each test case with the private auth header", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(
        async () => new Response(JSON.stringify({ token: "token-1" }), { status: 201 }),
      );
    const provider = createJudge0Provider({
      endpoint: "https://runner.internal/",
      apiKey: "rotated-secret",
      fetchImpl,
    });

    await expect(
      provider.submit({
        language: "python",
        sourceCode: "print(input())",
        tests: [
          { input: "1", expected: "1" },
          { input: "2", expected: "2" },
        ],
      }),
    ).resolves.toEqual([
      { token: "token-1", testIndex: 0 },
      { token: "token-1", testIndex: 1 },
    ]);

    expect(fetchImpl).toHaveBeenNthCalledWith(
      1,
      "https://runner.internal/submissions?base64_encoded=false&wait=false",
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Auth-Token": "rotated-secret" }),
        body: expect.stringContaining('"language_id":71'),
      }),
    );
  });

  it("surfaces provider failures without executing code locally", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 503 }));
    const provider = createJudge0Provider({
      endpoint: "https://runner.internal",
      apiKey: "secret",
      fetchImpl,
    });

    await expect(
      provider.submit({
        language: "python",
        sourceCode: "print(1)",
        tests: [{ input: "", expected: "1" }],
      }),
    ).rejects.toThrow("returned 503");
  });
});
