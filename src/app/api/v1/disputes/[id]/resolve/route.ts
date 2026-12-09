import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  resolution: z.string().trim().min(10).max(5000),
  score: z.number().min(0).max(100).optional(),
});
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_resolution" }, { status: 400 });
  const { id } = await context.params;
  try {
    await prisma.$transaction(async (tx) => {
      const dispute = await tx.gradeDispute.findUnique({
        where: { id },
        include: { submission: { select: { score: true } } },
      });
      if (!dispute) throw new Error("not_found");
      const updated = await tx.gradeDispute.updateMany({
        where: { id, status: "OPEN" },
        data: { status: "RESOLVED", resolution: parsed.data.resolution, resolvedAt: new Date() },
      });
      if (updated.count !== 1) throw new Error("already_resolved");
      if (parsed.data.score !== undefined)
        await tx.submission.update({
          where: { id: dispute.submissionId },
          data: {
            score: parsed.data.score,
            status: parsed.data.score === 100 ? "PASSED" : "FAILED",
          },
        });
      await tx.auditEvent.create({
        data: {
          actorId: actor.id,
          action: "dispute.resolved",
          entityType: "GradeDispute",
          entityId: id,
          metadata: {
            previousScore:
              dispute.submission.score === null ? null : Number(dispute.submission.score),
            score:
              parsed.data.score ??
              (dispute.submission.score === null ? null : Number(dispute.submission.score)),
          },
        },
      });
      await tx.notification.create({
        data: {
          userId: dispute.studentId,
          channel: "IN_APP",
          eventId: `dispute-resolved:${id}`,
          title: "Grade review resolved",
          body: "Your grade review is complete. Open your assignment attempt history for the resolution.",
        },
      });
    });
    return NextResponse.json({ status: "resolved" });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    return NextResponse.json(
      {
        error:
          reason === "not_found" || reason === "already_resolved" ? reason : "resolution_failed",
      },
      { status: reason === "not_found" ? 404 : reason === "already_resolved" ? 409 : 503 },
    );
  }
}
