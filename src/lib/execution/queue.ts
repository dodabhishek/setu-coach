import { NextResponse } from "next/server";
import { Prisma, SubmissionMode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { runCodeSchema } from "@/lib/assessments/coding-validation";
import { publishedLearning } from "@/lib/assessments/learner";

export async function queueCoding(request: Request, assignmentId: string, mode: SubmissionMode) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = runCodeSchema.safeParse(input);
  if (!parsed.success || !parsed.data.code.trim())
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  try {
    const submission = await prisma.$transaction(
      async (tx) => {
        const assignment = await tx.assignment.findFirst({
          where: {
            id: assignmentId,
            type: "CODING",
            ...publishedLearning,
            coding: { isNot: null },
          },
          select: { id: true, cohortId: true, dueAt: true, maxAttempts: true },
        });
        if (!assignment) throw new Error("coding_assignment_unavailable");
        const enrollment = await tx.cohortEnrollment.findUnique({
          where: { cohortId_userId: { cohortId: assignment.cohortId, userId: user.id } },
        });
        if (enrollment?.status !== "ACTIVE") throw new Error("forbidden");
        if (mode === "FINAL" && assignment.dueAt && assignment.dueAt < new Date())
          throw new Error("assignment_closed");
        const busy = await tx.submission.count({
          where: { userId: user.id, code: { not: null }, status: { in: ["QUEUED", "RUNNING"] } },
        });
        const recent = await tx.submission.count({
          where: {
            userId: user.id,
            code: { not: null },
            submittedAt: { gte: new Date(Date.now() - 60_000) },
          },
        });
        if (busy >= 2 || recent >= 5) throw new Error("execution_rate_limit");
        const attempts = await tx.submission.count({
          where: { assignmentId, userId: user.id, mode },
        });
        if (
          mode === "FINAL" &&
          assignment.maxAttempts !== null &&
          attempts >= assignment.maxAttempts
        )
          throw new Error("attempt_limit_reached");
        if (
          mode === "RUN_CODE" &&
          !(await tx.testCase.count({ where: { problemId: assignmentId, isHidden: false } }))
        )
          throw new Error("no_visible_tests");
        return tx.submission.create({
          data: {
            assignmentId,
            userId: user.id,
            mode,
            attemptNo: attempts + 1,
            code: parsed.data.code,
            status: "QUEUED",
          },
          select: { id: true, status: true, mode: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json(
      { submissionId: submission.id, status: submission.status, mode: submission.mode },
      { status: 202 },
    );
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason === "forbidden") return NextResponse.json({ error: reason }, { status: 403 });
    if (reason === "coding_assignment_unavailable")
      return NextResponse.json({ error: reason }, { status: 404 });
    if (reason === "execution_rate_limit")
      return NextResponse.json({ error: reason }, { status: 429 });
    if (["assignment_closed", "attempt_limit_reached", "no_visible_tests"].includes(reason))
      return NextResponse.json({ error: reason }, { status: 409 });
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2034", "P2002"].includes(error.code)
    )
      return NextResponse.json({ error: "submission_conflict" }, { status: 409 });
    return NextResponse.json({ error: "queue_unavailable" }, { status: 503 });
  }
}
