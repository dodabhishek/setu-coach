export type ScorecardInputs = {
  attendancePct: number;
  watchPct: number;
  quizPct: number;
  codingPct: number;
  weights: { attendance: number; watch: number; quiz: number; coding: number };
};

export function calculateScorecard(inputs: ScorecardInputs) {
  const { attendance, watch, quiz, coding } = inputs.weights;
  const totalWeight = attendance + watch + quiz + coding;
  if (totalWeight !== 100) throw new Error("Scorecard weights must total 100");

  const weightedTotal =
    inputs.attendancePct * attendance +
    inputs.watchPct * watch +
    inputs.quizPct * quiz +
    inputs.codingPct * coding;
  const overallPct = Math.round((weightedTotal / 100) * 100) / 100;
  return { ...inputs, overallPct };
}
