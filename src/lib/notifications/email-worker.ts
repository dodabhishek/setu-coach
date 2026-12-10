import { prisma } from "@/lib/prisma";
import type { createEmailProvider } from "./email";
import { unsealText } from "@/lib/security/sealed-text";

export async function processEmail(provider: ReturnType<typeof createEmailProvider>) {
  const job = await prisma.emailJob.findFirst({
    where: { status: "PENDING", nextAttemptAt: { lte: new Date() } },
    orderBy: { createdAt: "asc" },
  });
  if (!job) return false;
  // Stop before the provider's 24-hour idempotency window expires.
  if (
    job.attempts >= 6 ||
    (job.firstAttemptAt && Date.now() - job.firstAttemptAt.getTime() >= 23 * 60 * 60_000)
  ) {
    await prisma.emailJob.updateMany({
      where: { id: job.id, status: "PENDING", attempts: job.attempts },
      data: { status: "FAILED" },
    });
    return true;
  }
  const claimed = await prisma.emailJob.updateMany({
    where: {
      id: job.id,
      status: "PENDING",
      attempts: job.attempts,
      nextAttemptAt: job.nextAttemptAt,
    },
    data: {
      attempts: { increment: 1 },
      firstAttemptAt: job.firstAttemptAt ?? new Date(),
      nextAttemptAt: new Date(Date.now() + 120_000),
    },
  });
  if (!claimed.count) return false;
  const owned = { id: job.id, status: "PENDING", attempts: job.attempts + 1 };
  try {
    await provider.send({ ...job, text: unsealText(job.text) });
    await prisma.emailJob.updateMany({
      where: owned,
      data: { status: "ACCEPTED", acceptedAt: new Date() },
    });
  } catch (error) {
    console.error(
      `Email delivery failed for job ${job.id}:`,
      error instanceof Error ? error.message : "unknown provider error",
    );
    await prisma.emailJob.updateMany({
      where: owned,
      data: {
        nextAttemptAt: new Date(Date.now() + Math.min(60_000 * 2 ** job.attempts, 60 * 60_000)),
      },
    });
  }
  return true;
}
