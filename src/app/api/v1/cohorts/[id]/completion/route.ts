import { NextResponse } from "next/server";
import { SubmissionMode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { evaluateCompletion } from "@/lib/certificates/completion";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: cohortId } = await context.params;

  const cohort = await prisma.cohort.findUnique({
    where: { id: cohortId },
    include: {
      completionConfig: true,
      sessions: { select: { id: true } },
      assignments: { where: { status: "PUBLISHED" }, select: { id: true, type: true } },
    },
  });
  if (!cohort) return NextResponse.json({ error: "cohort_not_found" }, { status: 404 });
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId, userId: user.id } },
  });
  if (enrollment?.status !== "ACTIVE" && user.role === "STUDENT")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const [attendance, progress, submissions] = await Promise.all([
    prisma.attendanceRecord.findMany({ where: { session: { cohortId }, userId: user.id } }),
    prisma.sessionProgress.findMany({ where: { session: { cohortId }, userId: user.id } }),
    prisma.submission.findMany({
      where: { assignment: { cohortId }, userId: user.id, mode: SubmissionMode.FINAL },
      select: { score: true, assignment: { select: { type: true } } },
    }),
  ]);
  const average = (values: number[]) =>
    values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  const metrics = {
    attendancePct: attendance.length
      ? average(attendance.map((item) => Number(item.participationPct)))
      : 0,
    watchPct: cohort.sessions.length
      ? (progress.filter((item) => item.completed).length / cohort.sessions.length) * 100
      : 0,
    quizPct: average(
      submissions
        .filter((item) => item.assignment.type === "QUIZ")
        .map((item) => Number(item.score ?? 0)),
    ),
    codingPct: average(
      submissions
        .filter((item) => item.assignment.type === "CODING")
        .map((item) => Number(item.score ?? 0)),
    ),
  };
  const config = cohort.completionConfig ?? {
    attendanceMinPct: 80,
    watchMinPct: 80,
    quizMinPct: 60,
    codingMinPct: 60,
  };
  const eligibility = evaluateCompletion(metrics, {
    attendancePct: Number(config.attendanceMinPct),
    watchPct: Number(config.watchMinPct),
    quizPct: Number(config.quizMinPct),
    codingPct: Number(config.codingMinPct),
  });
  return NextResponse.json({
    cohortId,
    userId: user.id,
    metrics,
    thresholds: config,
    ...eligibility,
  });
}
