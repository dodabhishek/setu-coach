import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { sessionSchema } from "@/lib/cohorts/validation";
import { canTransitionSession } from "@/lib/cohorts/session-lifecycle";

const transitionSchema = z
  .object({ status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]) })
  .strict();
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; sessionId: string }> },
) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const details = sessionSchema.safeParse(input);
  const transition = transitionSchema.safeParse(input);
  if (!details.success && !transition.success)
    return NextResponse.json({ error: "invalid_session" }, { status: 400 });
  const { id: cohortId, sessionId } = await context.params;
  const current = await prisma.learningSession.findFirst({
    where: { id: sessionId, cohortId, cohort: { status: { not: "ARCHIVED" } } },
  });
  if (!current) return NextResponse.json({ error: "session_unavailable" }, { status: 404 });
  if (
    details.success
      ? !["DRAFT", "SCHEDULED"].includes(current.status)
      : !transition.success || !canTransitionSession(current.status, transition.data.status)
  )
    return NextResponse.json({ error: "invalid_transition" }, { status: 409 });
  const data = details.success
    ? {
        title: details.data.title,
        startsAt: new Date(details.data.startsAt),
        endsAt: new Date(details.data.endsAt),
        meetUrl: details.data.meetUrl ?? null,
        summaryMd: details.data.summaryMd ?? null,
      }
    : { status: transition.data!.status };
  try {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.learningSession.updateMany({
        where: { id: sessionId, cohortId, updatedAt: current.updatedAt, status: current.status },
        data,
      });
      if (updated.count !== 1) throw new Error("conflict");
      await tx.auditEvent.create({
        data: {
          actorId: actor.id,
          action: details.success ? "session.updated" : "session.status_changed",
          entityType: "LearningSession",
          entityId: sessionId,
          metadata: { from: current.status, to: "status" in data ? data.status : current.status },
        },
      });
    });
    return NextResponse.json({ status: "updated" });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message === "conflict"
            ? "session_conflict"
            : "update_failed",
      },
      { status: error instanceof Error && error.message === "conflict" ? 409 : 503 },
    );
  }
}
