import { describe, expect, it, vi } from "vitest";
import { createJudge0Provider } from "./provider";

describe("Judge0 execution provider", () => {
  it("reads pending and completed results with authorization", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => new Response(JSON.stringify({ status: { id: 2 } })))
      .mockImplementationOnce(
        async () => new Response(JSON.stringify({ status: { id: 3 }, stdout: "ok\n" })),
      );
    const provider = createJudge0Provider({
      endpoint: "https://runner.internal",
      apiKey: "secret",
      fetchImpl,
    });

    await expect(provider.getResult("token-1")).resolves.toEqual({ state: "pending" });
    await expect(provider.getResult("token-1")).resolves.toEqual({
      state: "completed",
      statusId: 3,
      passed: true,
      actual: "ok\n",
      error: null,
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://runner.internal/submissions/token-1?base64_encoded=false",
      expect.objectContaining({ headers: { "X-Auth-Token": "secret" } }),
    );
  });

  it("reports failed executions and rejects malformed provider statuses", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(
        async () => new Response(JSON.stringify({ status: { id: 5 }, stderr: "time limit" })),
      )
      .mockImplementationOnce(async () => new Response(JSON.stringify({ status: {} })));
    const provider = createJudge0Provider({
      endpoint: "https://runner.internal",
      apiKey: "secret",
      fetchImpl,
    });

    await expect(provider.getResult("token-2")).resolves.toEqual({
      state: "completed",
      statusId: 5,
      passed: false,
      actual: null,
      error: "time limit",
    });
    await expect(provider.getResult("token-2")).rejects.toThrow("invalid status");
    await expect(provider.getResult("../bad")).rejects.toThrow("Invalid provider token");
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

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
    const options = fetchImpl.mock.calls[0][1];
    expect(JSON.parse(options?.body as string)).toMatchObject({
      cpu_time_limit: 2,
      wall_time_limit: 5,
      memory_limit: 128_000,
      max_file_size: 64,
      max_processes_and_or_threads: 16,
      enable_network: false,
    });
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
