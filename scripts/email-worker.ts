import { loadEnvConfig } from "@next/env";
import { createEmailProvider } from "../src/lib/notifications/email";
import { processEmail } from "../src/lib/notifications/email-worker";
import { prisma } from "../src/lib/prisma";

loadEnvConfig(process.cwd());

async function main() {
  const key = process.env.EMAIL_PROVIDER_TOKEN;
  const sender = process.env.EMAIL_FROM;
  if (!key || !sender) throw new Error("Configure email sender and provider token");
  const provider = createEmailProvider(key, sender);
  let stopped = false;
  process.on("SIGINT", () => {
    stopped = true;
  });
  process.on("SIGTERM", () => {
    stopped = true;
  });
  while (!stopped) {
    await processEmail(provider);
    if (process.argv.includes("--once")) break;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
main()
  .catch(() => {
    process.stderr.write("Email worker failed. Check database and sender configuration.\n");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
