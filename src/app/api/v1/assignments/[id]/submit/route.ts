import { NextResponse } from "next/server";
import { SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { scoreQuiz } from "@/lib/assessments/quiz";
import { quizSubmissionSchema } from "@/lib/assessments/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id: assignmentId } = await context.params;
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { quiz: { include: { questions: true } } },
  });
  if (
    !assignment ||
    assignment.type !== "QUIZ" ||
    assignment.status !== "PUBLISHED" ||
    !assignment.quiz
  ) {
    return NextResponse.json({ error: "quiz_unavailable" }, { status: 404 });
  }

  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId: assignment.cohortId, userId: user.id } },
  });
  if (enrollment?.status !== "ACTIVE")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (assignment.dueAt && assignment.dueAt < new Date())
    return NextResponse.json({ error: "quiz_closed" }, { status: 409 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = quizSubmissionSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_submission" }, { status: 400 });

  const attempts = await prisma.submission.count({ where: { assignmentId, userId: user.id } });
  if (
    assignment.maxAttempts !== null &&
    assignment.maxAttempts !== undefined &&
    attempts >= assignment.maxAttempts
  ) {
    return NextResponse.json({ error: "attempt_limit_reached" }, { status: 409 });
  }

  const result = scoreQuiz(assignment.quiz.questions, parsed.data.answers);
  const submission = await prisma.submission.create({
    data: {
      assignmentId,
      userId: user.id,
      attemptNo: attempts + 1,
      answers: parsed.data.answers,
      score: result.score,
      status: result.score === 100 ? SubmissionStatus.PASSED : SubmissionStatus.FAILED,
    },
  });

  const feedbackReleased = assignment.quiz.feedbackAt
    ? assignment.quiz.feedbackAt <= new Date()
    : false;
  return NextResponse.json(
    {
      submissionId: submission.id,
      attemptNo: submission.attemptNo,
      score: result.score,
      correct: result.correct,
      total: result.total,
      feedback: feedbackReleased
        ? assignment.quiz.questions.map((question) => ({
            id: question.id,
            correctIndex: question.correctIndex,
            explanation: question.explanation,
          }))
        : undefined,
    },
    { status: 201 },
  );
}
