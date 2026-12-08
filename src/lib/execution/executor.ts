import { env } from "node:process";

export type ExecutionInput = {
  sourceCode: string;
  stdin: string;
  expectedOutput: string;
};

export type ExecutionOutput = {
  status: "PASSED" | "FAILED" | "TIMEOUT" | "ERROR";
  stdout?: string;
  stderr?: string;
  durationMs?: number;
};

export type FetchLike = typeof fetch;

export class CodeExecutionError extends Error {}

export class HttpCodeExecutor {
  constructor(
    private readonly endpoint: string,
    private readonly apiKey: string,
    private readonly fetchImpl: FetchLike = fetch,
    private readonly timeoutMs = 5_000,
  ) {}

  async execute(input: ExecutionInput): Promise<ExecutionOutput> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(this.endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ language: "python", ...input }),
        signal: controller.signal,
      });

      if (!response.ok) throw new CodeExecutionError(`Executor returned HTTP ${response.status}`);
      const body = (await response.json()) as {
        status?: string;
        stdout?: string;
        stderr?: string;
        durationMs?: number;
      };
      const status = body.status;
      if (
        status !== "PASSED" &&
        status !== "FAILED" &&
        status !== "TIMEOUT" &&
        status !== "ERROR"
      ) {
        throw new CodeExecutionError("Executor returned an invalid status");
      }
      return { status, stdout: body.stdout, stderr: body.stderr, durationMs: body.durationMs };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return { status: "TIMEOUT" };
      if (error instanceof CodeExecutionError) throw error;
      throw new CodeExecutionError("Executor request failed");
    } finally {
      clearTimeout(timeout);
    }
  }
}
