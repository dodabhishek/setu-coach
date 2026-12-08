import { describe, expect, it, vi } from "vitest";
import { HttpCodeExecutor } from "./executor";

describe("HTTP code executor", () => {
  it("sends Python execution requests with an authorization header", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ status: "PASSED", stdout: "2" }), { status: 200 }),
      );
    const executor = new HttpCodeExecutor("https://executor.test/run", "test-api-key", fetchMock);
    const result = await executor.execute({
      sourceCode: "print(1 + 1)",
      stdin: "",
      expectedOutput: "2",
    });

    expect(result.status).toBe("PASSED");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://executor.test/run",
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: "Bearer test-api-key" }),
      }),
    );
  });

  it("maps an aborted executor request to TIMEOUT", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("aborted"), { name: "AbortError" }));
    const executor = new HttpCodeExecutor("https://executor.test/run", "test-api-key", fetchMock);
    await expect(
      executor.execute({ sourceCode: "while True: pass", stdin: "", expectedOutput: "" }),
    ).resolves.toEqual({ status: "TIMEOUT" });
  });
});
