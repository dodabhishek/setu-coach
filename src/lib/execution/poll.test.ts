import { describe, expect, it, vi } from "vitest";
import { pollExecutionResult } from "./poll";

describe("execution result polling", () => {
  it("waits for pending jobs and returns the completed result", async () => {
    const getResult = vi.fn().mockResolvedValueOnce({ state: "pending" }).mockResolvedValueOnce({
      state: "completed",
      statusId: 3,
      passed: true,
      actual: "ok",
      error: null,
    });
    const wait = vi.fn(async () => {});

    await expect(pollExecutionResult({ getResult }, "job-1", { wait })).resolves.toMatchObject({
      state: "completed",
      passed: true,
    });
    expect(getResult).toHaveBeenCalledTimes(2);
    expect(wait).toHaveBeenCalledExactlyOnceWith(1_000);
  });

  it("stops after the poll limit and does not delay after the last attempt", async () => {
    const getResult = vi.fn().mockResolvedValue({ state: "pending" });
    const wait = vi.fn(async () => {});

    await expect(
      pollExecutionResult({ getResult }, "job-2", { maxPolls: 3, wait }),
    ).rejects.toThrow("polling timed out");
    expect(getResult).toHaveBeenCalledTimes(3);
    expect(wait).toHaveBeenCalledTimes(2);
  });

  it("propagates provider outages without repeating a failed request", async () => {
    const getResult = vi.fn().mockRejectedValue(new Error("provider unavailable"));
    await expect(pollExecutionResult({ getResult }, "job-3")).rejects.toThrow(
      "provider unavailable",
    );
    expect(getResult).toHaveBeenCalledTimes(1);
  });
});
