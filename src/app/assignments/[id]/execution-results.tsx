"use client";
import { useEffect, useState } from "react";

type Result = {
  status: string;
  score: number | null;
  results: {
    testCaseId: string;
    passed: boolean | null;
    actual: string | null;
    error: string | null;
  }[];
};
export function ExecutionResults({ submissionId }: { submissionId: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setError("");
    async function poll() {
      try {
        const response = await fetch(`/api/v1/submissions/${submissionId}`, {
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error("Could not load this submission. Check your access and try again.");
        const data = (await response.json()) as Result;
        if (controller.signal.aborted) return;
        setResult(data);
        if (["QUEUED", "RUNNING"].includes(data.status) && ++attempts < 60)
          timer = setTimeout(poll, 2000);
      } catch (reason) {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : "Could not load results.");
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [submissionId, refresh]);
  return (
    <section aria-live="polite">
      <h2>Execution results</h2>
      {error && <p role="alert">{error}</p>}
      {!result ? (
        <p>Loading results…</p>
      ) : (
        <>
          <p>
            {result.status} · Score: {result.score ?? "Pending"}
          </p>
          {result.results.map((test, index) => (
            <article key={test.testCaseId}>
              <h3>
                Visible test {index + 1}:{" "}
                {test.passed === null ? "Pending" : test.passed ? "Passed" : "Failed"}
              </h3>
              {test.actual !== null && <pre>{test.actual}</pre>}
              {test.error && <pre>{test.error}</pre>}
            </article>
          ))}
          <p>Final scores include hidden tests. Hidden test details are private.</p>
        </>
      )}
      <button
        type="button"
        className="text-button"
        onClick={() => setRefresh((value) => value + 1)}
      >
        Refresh results
      </button>
    </section>
  );
}
