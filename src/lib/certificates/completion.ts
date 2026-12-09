export type CompletionMetrics = {
  attendancePct: number;
  watchPct: number;
  quizPct: number;
  codingPct: number;
};

export type CompletionThresholds = CompletionMetrics;

export function evaluateCompletion(metrics: CompletionMetrics, thresholds: CompletionThresholds) {
  const checks = {
    attendance: metrics.attendancePct >= thresholds.attendancePct,
    watch: metrics.watchPct >= thresholds.watchPct,
    quiz: metrics.quizPct >= thresholds.quizPct,
    coding: metrics.codingPct >= thresholds.codingPct,
  };
  return { eligible: Object.values(checks).every(Boolean), checks };
}
