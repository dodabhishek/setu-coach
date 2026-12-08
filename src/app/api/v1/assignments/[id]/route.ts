import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      quiz: { include: { questions: { orderBy: { sortOrder: "asc" } } } },
      coding: { include: { testCases: { orderBy: { sortOrder: "asc" } } } },
    },
  });
  if (!assignment) return NextResponse.json({ error: "assignment_not_found" }, { status: 404 });

  const staffRoles: Role[] = [Role.SUPER_ADMIN, Role.COACH, Role.TA];
  const staff = staffRoles.includes(user.role);
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId: assignment.cohortId, userId: user.id } },
  });
  if (!staff && (assignment.status !== "PUBLISHED" || enrollment?.status !== "ACTIVE")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  if (assignment.type === "CODING" && assignment.coding) {
    return NextResponse.json({
      assignment: {
        id: assignment.id,
        title: assignment.title,
        type: assignment.type,
        status: assignment.status,
        dueAt: assignment.dueAt,
        coding: {
          statementMd: assignment.coding.statementMd,
          starterCode: assignment.coding.starterCode,
          language: assignment.coding.language,
          testCases: assignment.coding.testCases
            .filter((testCase) => staff || !testCase.isHidden)
            .map((testCase) => ({
              id: testCase.id,
              input: testCase.input,
              ...(staff ? { expected: testCase.expected, isHidden: testCase.isHidden } : {}),
            })),
        },
      },
    });
  }

  const questions = assignment.quiz?.questions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    options: question.options,
    ...(staff ? { correctIndex: question.correctIndex, explanation: question.explanation } : {}),
  }));
  return NextResponse.json({
    assignment: { ...assignment, quiz: assignment.quiz ? { ...assignment.quiz, questions } : null },
  });
}
