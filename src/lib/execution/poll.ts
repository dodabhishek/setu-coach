import type { ExecutionProvider, ProviderResult } from "./provider";

type PollOptions = {
  maxPolls?: number;
  intervalMs?: number;
  wait?: (milliseconds: number) => Promise<void>;
};

const sleep = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

// Called by a worker after it has persisted the provider token.
export async function pollExecutionResult(
  provider: Pick<ExecutionProvider, "getResult">,
  token: string,
  { maxPolls = 10, intervalMs = 1_000, wait = sleep }: PollOptions = {},
): Promise<Extract<ProviderResult, { state: "completed" }>> {
  if (!Number.isInteger(maxPolls) || maxPolls < 1 || maxPolls > 10)
    throw new Error("Invalid poll limit");
  if (!Number.isInteger(intervalMs) || intervalMs < 0 || intervalMs > 5_000)
    throw new Error("Invalid poll interval");

  for (let attempt = 0; attempt < maxPolls; attempt++) {
    const result = await provider.getResult(token);
    if (result.state === "completed") return result;
    if (attempt < maxPolls - 1) await wait(intervalMs);
  }

  throw new Error("Execution result polling timed out");
}
