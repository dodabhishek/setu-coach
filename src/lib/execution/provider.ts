import type { ExecutionRequest } from "@/lib/assessments/coding";

export type ProviderSubmission = {
  token: string;
  testIndex: number;
};

export type ExecutionProvider = {
  submit(request: ExecutionRequest): Promise<ProviderSubmission[]>;
};

type Judge0Options = {
  endpoint: string;
  apiKey: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

type Judge0SubmissionResponse = { token?: unknown };

const PYTHON_LANGUAGE_ID = 71;
const DEFAULT_TIMEOUT_MS = 5_000;

export function createJudge0Provider({
  endpoint,
  apiKey,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = fetch,
}: Judge0Options): ExecutionProvider {
  const baseUrl = endpoint.replace(/\/$/, "");

  return {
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
