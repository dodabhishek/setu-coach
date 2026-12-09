import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { quizAuthoringSchema } from "@/lib/assessments/validation";
import { codingAuthoringSchema } from "@/lib/assessments/coding-validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await context.params;
  const current = await prisma.assignment.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!["DRAFT", "IN_REVIEW"].includes(current.status))
    return NextResponse.json({ error: "assignment_locked" }, { status: 409 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const quiz = quizAuthoringSchema.safeParse(input);
  const coding = codingAuthoringSchema.safeParse(input);
  const parsed = current.type === "QUIZ" ? quiz : coding;
  if (!parsed.success || parsed.data.cohortId !== current.cohortId)
    return NextResponse.json({ error: "invalid_assignment" }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.assignment.updateMany({
        where: {
          id,
          updatedAt: current.updatedAt,
          status: { in: ["DRAFT", "IN_REVIEW"] },
          submissions: { none: {} },
          cohort: { status: { not: "ARCHIVED" } },
        },
        data: {
          title: parsed.data.title,
          maxAttempts: parsed.data.maxAttempts ?? null,
          dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
        },
      });
      if (updated.count !== 1) throw new Error("assignment_conflict");
      if (current.type === "QUIZ" && quiz.success) {
        await tx.quizQuestion.deleteMany({ where: { quizId: id } });
        await tx.quiz.update({
          where: { assignmentId: id },
          data: {
            timeLimitSec: quiz.data.timeLimitSec ?? null,
            feedbackAt: quiz.data.feedbackAt ? new Date(quiz.data.feedbackAt) : null,
            questions: { create: quiz.data.questions },
          },
        });
      } else if (coding.success) {
        await tx.testCase.deleteMany({ where: { problemId: id } });
        await tx.codingProblem.update({
          where: { assignmentId: id },
          data: {
            statementMd: coding.data.statementMd,
            starterCode: coding.data.starterCode,
            testCases: { create: coding.data.testCases },
          },
        });
      }
      await tx.auditEvent.create({
        data: {
          actorId: actor.id,
          action: "assignment.updated",
          entityType: "Assignment",
          entityId: id,
        },
      });
    });
    return NextResponse.json({ status: "updated" });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error && error.message === "assignment_conflict"
            ? "assignment_conflict"
            : "update_failed",
      },
      { status: error instanceof Error && error.message === "assignment_conflict" ? 409 : 503 },
    );
  }
}
