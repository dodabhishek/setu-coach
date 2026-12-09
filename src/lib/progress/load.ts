import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { calculateMetrics } from "./metrics";
import { calculateScorecard } from "./scorecard";
import { evaluateCompletion } from "@/lib/certificates/completion";

export async function loadLearnerProgress(
  cohortId: string,
  userId: string,
  client: Prisma.TransactionClient = prisma,
) {
  const cohort = await client.cohort.findUnique({
    where: { id: cohortId },
    include: {
      scorecardConfig: true,
      completionConfig: true,
      sessions: { where: { status: "COMPLETED" }, select: { id: true } },
      assignments: { where: { status: "PUBLISHED" }, select: { id: true, type: true } },
    },
  });
  if (!cohort) return null;
  const [attendance, progress, submissions] = await Promise.all([
    client.attendanceRecord.findMany({
      where: { session: { cohortId, status: "COMPLETED" }, userId },
      include: { session: { select: { title: true, startsAt: true } } },
      orderBy: { session: { startsAt: "desc" } },
    }),
    client.sessionProgress.findMany({ where: { session: { cohortId }, userId } }),
    client.submission.findMany({
      where: { assignment: { cohortId, status: "PUBLISHED" }, userId, mode: "FINAL" },
      select: { assignmentId: true, score: true },
    }),
  ]);
  const metrics = calculateMetrics({
    sessionIds: cohort.sessions.map((item) => item.id),
    assignments: cohort.assignments,
    attendance: attendance.map((item) => ({
      ...item,
      participationPct: Number(item.participationPct),
    })),
    progress,
    submissions: submissions.map((item) => ({
      ...item,
      score: item.score === null ? null : Number(item.score),
    })),
  });
  const config = cohort.scorecardConfig ?? {
    attendanceWeight: 25,
    watchWeight: 25,
    quizWeight: 25,
    codingWeight: 25,
    formulaVersion: 1,
  };
  const thresholds = cohort.completionConfig ?? {
    attendanceMinPct: 80,
    watchMinPct: 80,
    quizMinPct: 60,
    codingMinPct: 60,
  };
  const completion = evaluateCompletion(metrics, {
    attendancePct: Number(thresholds.attendanceMinPct),
    watchPct: Number(thresholds.watchMinPct),
    quizPct: Number(thresholds.quizMinPct),
    codingPct: Number(thresholds.codingMinPct),
  });
  return {
    cohortId,
    userId,
    metrics,
    thresholds,
    ...completion,
    formulaVersion: config.formulaVersion,
    scorecard: calculateScorecard({
      ...metrics,
      weights: {
        attendance: config.attendanceWeight,
        watch: config.watchWeight,
        quiz: config.quizWeight,
        coding: config.codingWeight,
      },
    }),
    attendance,
  };
}
