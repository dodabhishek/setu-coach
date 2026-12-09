import { NextResponse } from "next/server";
import { Prisma, SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { scoreQuiz } from "@/lib/assessments/quiz";
import { quizSubmissionSchema } from "@/lib/assessments/validation";
import { publishedLearning } from "@/lib/assessments/learner";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id: assignmentId } = await context.params;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = quizSubmissionSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_submission" }, { status: 400 });
  try {
    const response = await prisma.$transaction(
      async (tx) => {
        const assignment = await tx.assignment.findFirst({
          where: { id: assignmentId, ...publishedLearning },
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

        const enrollment = await tx.cohortEnrollment.findUnique({
          where: { cohortId_userId: { cohortId: assignment.cohortId, userId: user.id } },
        });
        if (enrollment?.status !== "ACTIVE")
          return NextResponse.json({ error: "forbidden" }, { status: 403 });
        if (assignment.dueAt && assignment.dueAt <= new Date())
          return NextResponse.json({ error: "quiz_closed" }, { status: 409 });

        const questions = assignment.quiz.questions;
        if (
          !questions.length ||
          Object.keys(parsed.data.answers).length !== questions.length ||
          questions.some((question) => {
            const answer = parsed.data.answers[question.id];
            return (
              !Array.isArray(question.options) ||
              answer === undefined ||
              answer >= question.options.length
            );
          })
        )
          return NextResponse.json({ error: "invalid_submission" }, { status: 400 });
        const attempts = await tx.submission.count({
          where: { assignmentId, userId: user.id, mode: "FINAL" },
        });
        if (
          assignment.maxAttempts !== null &&
          assignment.maxAttempts !== undefined &&
          attempts >= assignment.maxAttempts
        ) {
          return NextResponse.json({ error: "attempt_limit_reached" }, { status: 409 });
        }

        const result = scoreQuiz(assignment.quiz.questions, parsed.data.answers);
        const submission = await tx.submission.create({
          data: {
            assignmentId,
            userId: user.id,
            attemptNo: attempts + 1,
            mode: "FINAL",
            answers: parsed.data.answers,
            score: result.score,
            status: result.score === 100 ? SubmissionStatus.PASSED : SubmissionStatus.FAILED,
          },
        });

        const feedbackReleased = assignment.quiz.feedbackAt
          ? assignment.quiz.feedbackAt <= new Date()
          : false;
        return {
          body: {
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
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return response instanceof NextResponse
      ? response
      : NextResponse.json(response.body, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2034", "P2002"].includes(error.code)
    )
      return NextResponse.json({ error: "submission_conflict" }, { status: 409 });
    return NextResponse.json({ error: "submission_unavailable" }, { status: 503 });
  }
}
