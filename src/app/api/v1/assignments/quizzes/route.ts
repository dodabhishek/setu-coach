import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { quizAuthoringSchema } from "@/lib/assessments/validation";

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = quizAuthoringSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_quiz" }, { status: 400 });

  const cohort = await prisma.cohort.findUnique({ where: { id: parsed.data.cohortId } });
  if (!cohort || cohort.status === "ARCHIVED")
    return NextResponse.json({ error: "cohort_unavailable" }, { status: 404 });

  const { questions, dueAt, feedbackAt, ...assignmentData } = parsed.data;
  const assignment = await prisma.assignment.create({
    data: {
      cohortId: assignmentData.cohortId,
      title: assignmentData.title,
      type: "QUIZ",
      maxAttempts: assignmentData.maxAttempts,
      dueAt: dueAt ? new Date(dueAt) : undefined,
      quiz: {
        create: {
          timeLimitSec: assignmentData.timeLimitSec,
          feedbackAt: feedbackAt ? new Date(feedbackAt) : undefined,
          questions: { create: questions },
        },
      },
    },
    include: { quiz: { include: { questions: true } } },
  });

  return NextResponse.json({ assignment }, { status: 201 });
}
