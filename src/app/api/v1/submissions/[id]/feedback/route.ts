import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { queueLearningEmail } from "@/lib/notifications/email";

const schema = z.object({ body: z.string().trim().min(1).max(10000) });
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH, Role.TA]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_feedback" }, { status: 400 });
  const { id } = await context.params;
  const submission = await prisma.submission.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });
  if (!submission) return NextResponse.json({ error: "submission_not_found" }, { status: 404 });
  const feedback = await prisma.$transaction(async (tx) => {
    const feedback = await tx.gradeFeedback.create({
      data: {
        submissionId: id,
        authorId: actor.id,
        body: parsed.data.body,
        publishedAt: new Date(),
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: actor.id,
        action: "feedback.published",
        entityType: "GradeFeedback",
        entityId: feedback.id,
      },
    });
    await tx.notification.create({
      data: {
        userId: submission.userId,
        channel: "IN_APP",
        eventId: `feedback:${feedback.id}`,
        title: "New assignment feedback",
        body: "Your coach has added feedback. Open your assignment attempt history to read it.",
      },
    });
    await queueLearningEmail(tx, {
      userId: submission.userId,
      eventId: `feedback:${feedback.id}`,
      subject: "New assignment feedback",
      text: "Your coach has added feedback. Sign in to SetuCoach and open your assignment attempt history to read it.",
    });
    return feedback;
  });
  return NextResponse.json({ feedback: { id: feedback.id } }, { status: 201 });
}
