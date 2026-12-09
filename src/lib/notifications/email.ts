import type { Prisma } from "@prisma/client";

export async function queueLearningEmail(
  tx: Prisma.TransactionClient,
  input: { userId: string; eventId: string; subject: string; text: string },
) {
  const user = await tx.user.findUnique({
    where: { id: input.userId },
    select: {
      email: true,
      isActive: true,
      notificationPreference: { select: { learningRemindersEnabled: true } },
    },
  });
  if (!user?.isActive || user.notificationPreference?.learningRemindersEnabled === false) return;
  return tx.emailJob.upsert({
    where: { eventId: input.eventId },
    create: {
      eventId: input.eventId,
      recipient: user.email,
      subject: input.subject,
      text: input.text,
    },
    update: {},
  });
}

export function createEmailProvider(
  apiKey: string,
  sender: string,
  fetchImpl: typeof fetch = fetch,
) {
  return {
    async send(job: { id: string; recipient: string; subject: string; text: string }) {
      const response = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `setucoach/${job.id}`,
        },
        body: JSON.stringify({
          from: sender,
          to: [job.recipient],
          subject: job.subject,
          text: job.text,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error("Email provider rejected request");
      const data = (await response.json()) as { id?: unknown };
      if (typeof data.id !== "string" || !data.id)
        throw new Error("Invalid email provider response");
    },
  };
}
