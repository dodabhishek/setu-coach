import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { canChangeEnrollment, hasEnrollmentCapacity } from "@/lib/enrollment/transitions";

const schema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED", "WITHDRAWN"]) });
type Context = { params: Promise<{ id: string; enrollmentId: string }> };

export async function PATCH(request: Request, context: Context) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_status" }, { status: 400 });
  const { id, enrollmentId } = await context.params;
  try {
    const enrollment = await prisma.$transaction(
      async (tx) => {
        const cohort = await tx.cohort.findUnique({ where: { id } });
        const current = await tx.cohortEnrollment.findFirst({
          where: { id: enrollmentId, cohortId: id },
        });
        if (!cohort || !current) throw new Error("not_found");
        if (
          cohort.status === "ARCHIVED" ||
          !canChangeEnrollment(current.status, parsed.data.status)
        )
          throw new Error("invalid_transition");
        if (parsed.data.status === "ACTIVE") {
          const occupied = await tx.cohortEnrollment.count({
            where: {
              cohortId: id,
              id: { not: enrollmentId },
              status: { in: ["ACTIVE", "PENDING"] },
            },
          });
          if (!hasEnrollmentCapacity(cohort.capacity, occupied)) throw new Error("cohort_full");
        }
        const updated = await tx.cohortEnrollment.update({
          where: { id: enrollmentId },
          data: { status: parsed.data.status },
        });
        await tx.auditEvent.create({
          data: {
            actorId: actor.id,
            action: "enrollment.status_changed",
            entityType: "CohortEnrollment",
            entityId: enrollmentId,
            metadata: { from: current.status, to: updated.status },
          },
        });
        return { id: updated.id, status: updated.status };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ enrollment });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "not_found") return NextResponse.json({ error: reason }, { status: 404 });
    if (["invalid_transition", "cohort_full"].includes(reason))
      return NextResponse.json({ error: reason }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
      return NextResponse.json({ error: "enrollment_conflict" }, { status: 409 });
    return NextResponse.json({ error: "update_failed" }, { status: 503 });
  }
}
