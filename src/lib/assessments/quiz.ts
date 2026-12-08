export type QuizQuestionForScoring = { id: string; correctIndex: number };

export function scoreQuiz(
  questions: QuizQuestionForScoring[],
  answers: Record<string, number>,
): { score: number; correct: number; total: number } {
  const correct = questions.reduce(
    (count, question) => count + (answers[question.id] === question.correctIndex ? 1 : 0),
    0,
  );
  const total = questions.length;
  return { score: total === 0 ? 0 : Math.round((correct / total) * 10000) / 100, correct, total };
}
