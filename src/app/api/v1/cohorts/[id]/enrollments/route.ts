import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { queuePasswordSetup, recoveryOrigin } from "@/lib/auth/queue-setup";
import { hasEnrollmentCapacity } from "@/lib/enrollment/transitions";

const schema = z.object({
  email: z.string().trim().email().max(320),
  name: z.string().trim().min(2).max(120),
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
  if (!parsed.success) return NextResponse.json({ error: "invalid_invitation" }, { status: 400 });
  const { id: cohortId } = await context.params;
  try {
    const base = recoveryOrigin();
    const enrollment = await prisma.$transaction(
      async (tx) => {
        const cohort = await tx.cohort.findFirst({
          where: { id: cohortId, status: { not: "ARCHIVED" } },
          select: { capacity: true },
        });
        if (!cohort) throw new Error("cohort_unavailable");
        const user = await tx.user.upsert({
          where: { email: parsed.data.email.toLowerCase() },
          create: { email: parsed.data.email.toLowerCase(), name: parsed.data.name },
          update: {},
        });
        if (!user.isActive) throw new Error("user_unavailable");
        if (
          await tx.cohortEnrollment.findUnique({
            where: { cohortId_userId: { cohortId, userId: user.id } },
          })
        )
          throw new Error("already_enrolled");
        const occupied = await tx.cohortEnrollment.count({
          where: { cohortId, status: { in: ["ACTIVE", "PENDING"] } },
        });
        const status = hasEnrollmentCapacity(cohort.capacity, occupied) ? "PENDING" : "WAITLISTED";
        const enrollment = await tx.cohortEnrollment.create({
          data: { cohortId, userId: user.id, status, source: "staff_invitation" },
          select: { id: true, status: true },
        });
        await queuePasswordSetup(tx, user.id, user.email, base);
        await tx.notification.create({
          data: {
            userId: user.id,
            channel: "IN_APP",
            eventId: `invitation:${enrollment.id}`,
            title: "Cohort invitation",
            body: `You have been added to a cohort with status ${status}. Your coach will approve access when a place is available.`,
          },
        });
        await tx.auditEvent.create({
          data: {
            actorId: actor.id,
            action: "enrollment.invited",
            entityType: "CohortEnrollment",
            entityId: enrollment.id,
            metadata: { cohortId, userId: user.id, status },
          },
        });
        return enrollment;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ enrollment }, { status: 201 });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "cohort_unavailable")
      return NextResponse.json({ error: reason }, { status: 404 });
    if (
      ["already_enrolled", "user_unavailable"].includes(reason) ||
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        ["P2002", "P2034"].includes(error.code))
    )
      return NextResponse.json({ error: "invitation_conflict" }, { status: 409 });
    return NextResponse.json({ error: "invitation_unavailable" }, { status: 503 });
  }
}
