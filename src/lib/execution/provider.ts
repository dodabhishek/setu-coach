import type { ExecutionRequest } from "@/lib/assessments/coding";

export type ProviderSubmission = {
  token: string;
  testIndex: number;
};

export type ExecutionProvider = {
  submit(request: ExecutionRequest): Promise<ProviderSubmission[]>;
  getResult(token: string): Promise<ProviderResult>;
};

export type ProviderResult =
  | { state: "pending" }
  | {
      state: "completed";
      statusId: number;
      passed: boolean;
      actual: string | null;
      error: string | null;
    };

type Judge0Options = {
  endpoint: string;
  apiKey: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

type Judge0SubmissionResponse = { token?: unknown };
type Judge0ResultResponse = {
  status?: { id?: unknown };
  stdout?: unknown;
  stderr?: unknown;
  compile_output?: unknown;
  message?: unknown;
};

const PYTHON_LANGUAGE_ID = 71;
const DEFAULT_TIMEOUT_MS = 5_000;
// These limits must also be enforced by the isolated provider deployment.
const EXECUTION_LIMITS = {
  cpu_time_limit: 2,
  wall_time_limit: 5,
  memory_limit: 128_000,
  max_file_size: 64,
  max_processes_and_or_threads: 16,
  enable_network: false,
} as const;

export function createJudge0Provider({
  endpoint,
  apiKey,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = fetch,
}: Judge0Options): ExecutionProvider {
  const baseUrl = endpoint.replace(/\/$/, "");

  return {
    async getResult(token) {
      if (!/^[a-zA-Z0-9-]+$/.test(token)) throw new Error("Invalid provider token");
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(
          `${baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=false`,
          { headers: { "X-Auth-Token": apiKey }, signal: controller.signal },
        );
        if (!response.ok) throw new Error(`Execution provider returned ${response.status}`);

        const body = (await response.json()) as Judge0ResultResponse;
        const statusId = body.status?.id;
        if (typeof statusId !== "number" || !Number.isInteger(statusId) || statusId < 1)
          throw new Error("Execution provider returned an invalid status");
        if (statusId <= 2) return { state: "pending" };

        const error = body.stderr ?? body.compile_output ?? body.message;
        return {
          state: "completed",
          statusId,
          passed: statusId === 3,
          actual: typeof body.stdout === "string" ? body.stdout : null,
          error: typeof error === "string" ? error : null,
        };
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          throw new Error("Execution provider request timed out");
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    },
    async submit(request) {
      const submissions: ProviderSubmission[] = [];

      for (const [testIndex, test] of request.tests.entries()) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const response = await fetchImpl(
            `${baseUrl}/submissions?base64_encoded=false&wait=false`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Auth-Token": apiKey,
              },
              body: JSON.stringify({
                language_id: PYTHON_LANGUAGE_ID,
                source_code: request.sourceCode,
                stdin: test.input,
                expected_output: test.expected,
                ...EXECUTION_LIMITS,
              }),
              signal: controller.signal,
            },
          );

          if (!response.ok) {
            throw new Error(`Execution provider returned ${response.status}`);
          }

          const body = (await response.json()) as Judge0SubmissionResponse;
          if (typeof body.token !== "string" || body.token.length === 0) {
            throw new Error("Execution provider returned no submission token");
          }
          submissions.push({ token: body.token, testIndex });
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            throw new Error("Execution provider request timed out");
          }
          throw error;
        } finally {
          clearTimeout(timeout);
        }
      }

      return submissions;
    },
  };
}
