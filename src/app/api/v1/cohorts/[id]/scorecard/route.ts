import { NextResponse } from "next/server";
import { Role, SubmissionMode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { calculateScorecard } from "@/lib/progress/scorecard";

type RouteContext = { params: Promise<{ id: string }> };

function percentage(value: number, total: number) {
  return total === 0 ? 0 : Math.round((value / total) * 10000) / 100;
}

export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id: cohortId } = await context.params;
  const cohort = await prisma.cohort.findUnique({
    where: { id: cohortId },
    include: {
      scorecardConfig: true,
      sessions: { select: { id: true } },
      assignments: { where: { status: "PUBLISHED" }, select: { id: true, type: true } },
    },
  });
  if (!cohort) return NextResponse.json({ error: "cohort_not_found" }, { status: 404 });

  const staffRoles: Role[] = [Role.SUPER_ADMIN, Role.COACH, Role.TA];
  const staff = staffRoles.includes(user.role);
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId, userId: user.id } },
  });
  if (!staff && enrollment?.status !== "ACTIVE")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const [attendance, progress, submissions] = await Promise.all([
    prisma.attendanceRecord.findMany({ where: { session: { cohortId }, userId: user.id } }),
    prisma.sessionProgress.findMany({ where: { session: { cohortId }, userId: user.id } }),
    prisma.submission.findMany({
      where: { assignment: { cohortId }, userId: user.id, mode: SubmissionMode.FINAL },
      select: { assignmentId: true, score: true, assignment: { select: { type: true } } },
    }),
  ]);

  const attendancePct = percentage(
    attendance.reduce((sum, item) => sum + Number(item.participationPct), 0),
    Math.max(attendance.length, cohort.sessions.length) * 100,
  );
  const watchPct = percentage(
    progress.filter((item) => item.completed).length,
    cohort.sessions.length,
  );
  const quizScores = submissions
    .filter((item) => item.assignment.type === "QUIZ")
    .map((item) => Number(item.score ?? 0));
  const codingScores = submissions
    .filter((item) => item.assignment.type === "CODING")
    .map((item) => Number(item.score ?? 0));
  const quizPct = quizScores.length
    ? quizScores.reduce((sum, score) => sum + score, 0) / quizScores.length
    : 0;
  const codingPct = codingScores.length
    ? codingScores.reduce((sum, score) => sum + score, 0) / codingScores.length
    : 0;
  const config = cohort.scorecardConfig ?? {
    attendanceWeight: 25,
    watchWeight: 25,
    quizWeight: 25,
    codingWeight: 25,
    formulaVersion: 1,
  };
  const scorecard = calculateScorecard({
    attendancePct,
    watchPct,
    quizPct,
    codingPct,
    weights: {
      attendance: config.attendanceWeight,
      watch: config.watchWeight,
      quiz: config.quizWeight,
      coding: config.codingWeight,
    },
  });

  return NextResponse.json({
    cohortId,
    userId: user.id,
    formulaVersion: config.formulaVersion,
    ...scorecard,
  });
}
