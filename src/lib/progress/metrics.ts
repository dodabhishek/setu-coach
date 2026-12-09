type Assignment = { id: string; type: string };
export function calculateMetrics(input: {
  sessionIds: string[];
  attendance: { sessionId: string; participationPct: number }[];
  progress: { sessionId: string; completed: boolean }[];
  assignments: Assignment[];
  submissions: { assignmentId: string; score: number | null }[];
}) {
  const sessionIds = new Set(input.sessionIds);
  const percentage = (sum: number, count: number) =>
    count ? Math.round((sum / count) * 100) / 100 : 0;
  const best = new Map<string, number>();
  for (const submission of input.submissions)
    best.set(
      submission.assignmentId,
      Math.max(best.get(submission.assignmentId) ?? 0, submission.score ?? 0),
    );
  const averageScore = (type: string) => {
    const assignments = input.assignments.filter((item) => item.type === type);
    return percentage(
      assignments.reduce((sum, item) => sum + (best.get(item.id) ?? 0), 0),
      assignments.length,
    );
  };
  return {
    attendancePct: percentage(
      input.attendance
        .filter((item) => sessionIds.has(item.sessionId))
        .reduce((sum, item) => sum + item.participationPct, 0),
      sessionIds.size,
    ),
    watchPct: percentage(
      new Set(
        input.progress
          .filter((item) => item.completed && sessionIds.has(item.sessionId))
          .map((item) => item.sessionId),
      ).size * 100,
      sessionIds.size,
    ),
    quizPct: averageScore("QUIZ"),
    codingPct: averageScore("CODING"),
  };
}
