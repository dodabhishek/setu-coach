export const MAX_CODE_LENGTH = 100_000;
export const SUPPORTED_LANGUAGE = "python" as const;

export type ExecutionRequest = {
  language: typeof SUPPORTED_LANGUAGE;
  sourceCode: string;
  tests: Array<{ input: string; expected: string }>;
};

// The application creates a request for an isolated worker. It never evaluates source code itself.
export function buildExecutionRequest(
  sourceCode: string,
  tests: ExecutionRequest["tests"],
): ExecutionRequest {
  if (sourceCode.length > MAX_CODE_LENGTH) throw new Error("Source code exceeds the maximum size");
  return { language: SUPPORTED_LANGUAGE, sourceCode, tests };
}
