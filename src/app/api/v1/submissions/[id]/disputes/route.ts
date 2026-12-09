import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";

const schema = z.object({ reason: z.string().trim().min(10).max(5000) });
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_reason" }, { status: 400 });
  const { id } = await context.params;
  try {
    const dispute = await prisma.$transaction(
      async (tx) => {
        const submission = await tx.submission.findFirst({
          where: {
            id,
            userId: user.id,
            mode: "FINAL",
            status: { in: ["PASSED", "FAILED", "ERROR", "TIMEOUT"] },
            assignment: {
              status: "PUBLISHED",
              cohort: { enrollments: { some: { userId: user.id, status: "ACTIVE" } } },
            },
          },
          select: { id: true },
        });
        if (!submission) throw new Error("submission_unavailable");
        if (await tx.gradeDispute.findFirst({ where: { submissionId: id } }))
          throw new Error("dispute_exists");
        const dispute = await tx.gradeDispute.create({
          data: { submissionId: id, studentId: user.id, reason: parsed.data.reason },
        });
        await tx.auditEvent.create({
          data: {
            actorId: user.id,
            action: "dispute.opened",
            entityType: "GradeDispute",
            entityId: dispute.id,
          },
        });
        return { id: dispute.id };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ dispute }, { status: 201 });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "submission_unavailable")
      return NextResponse.json({ error: reason }, { status: 404 });
    if (
      reason === "dispute_exists" ||
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034")
    )
      return NextResponse.json({ error: "dispute_conflict" }, { status: 409 });
    return NextResponse.json({ error: "dispute_failed" }, { status: 503 });
  }
}
