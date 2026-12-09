export function visibleResults(
  results: {
    testCaseId: string;
    passed: boolean;
    actual: string | null;
    error: string | null;
    completedAt: Date | null;
  }[],
  visibleIds: Set<string>,
) {
  return results
    .filter((result) => visibleIds.has(result.testCaseId))
    .map((result) => ({
      testCaseId: result.testCaseId,
      passed: result.completedAt ? result.passed : null,
      actual: result.actual,
      error: result.error,
    }));
}
