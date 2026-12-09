import { createJudge0Provider } from "../src/lib/execution/provider";
import { processExecution } from "../src/lib/execution/worker";
import { prisma } from "../src/lib/prisma";

async function main() {
  const endpoint = process.env.EXECUTION_PROVIDER_URL;
  const apiKey = process.env.EXECUTION_PROVIDER_TOKEN;
  if (!endpoint || !apiKey || new URL(endpoint).protocol !== "https:")
    throw new Error("Configure an HTTPS execution provider and token");
  const provider = createJudge0Provider({ endpoint, apiKey });
  let stopped = false;
  process.on("SIGTERM", () => {
    stopped = true;
  });
  process.on("SIGINT", () => {
    stopped = true;
  });
  while (!stopped) {
    await processExecution(provider);
    if (!process.argv.includes("--once")) await new Promise((resolve) => setTimeout(resolve, 1000));
    else break;
  }
}
main()
  .catch(() => {
    process.stderr.write("Execution worker failed. Check database and provider configuration.\n");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
