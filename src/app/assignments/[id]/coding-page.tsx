"use client";

import { FormEvent, useEffect, useState } from "react";
import { ExecutionResults } from "./execution-results";
import { learnerDate } from "@/lib/learner-date";

type TestCase = { id: string; input: string };

type CodingAssignment = {
  id: string;
  title: string;
  dueAt: string | null;
  attemptsUsed: number;
  maxAttempts: number | null;
  timezone: string;
  coding?: {
    statementMd: string;
    starterCode: string;
    language: string;
    testCases: TestCase[];
  } | null;
};

type CodingPageProps = { assignmentId: string };

export function CodingPage({ assignmentId }: CodingPageProps) {
  const [assignment, setAssignment] = useState<CodingAssignment | null>(null);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "queued">("loading");
  const [error, setError] = useState<string | null>(null);
  const [submissionId, setSubmissionId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setAssignment(null);
    setError(null);
    setSubmissionId(null);
    setStatus("loading");
    fetch(`/api/v1/assignments/${assignmentId}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            response.status === 401
              ? "Please sign in to continue."
              : "This assignment is unavailable.",
          );
        return (await response.json()) as { assignment: CodingAssignment };
      })
      .then(({ assignment: data }) => {
        if (cancelled) return;
        setAssignment(data);
        setCode(data.coding?.starterCode ?? "");
        setStatus("idle");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : "We could not load this assignment.");
        setStatus("idle");
      });

    return () => {
      cancelled = true;
    };
  }, [assignmentId]);

  async function runCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const final =
      ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "FINAL";
    if (!code.trim()) {
      setError("Add some code before running it.");
      return;
    }

    setError(null);
    setStatus("loading");
    try {
      const response = await fetch(
        `/api/v1/assignments/${assignmentId}/${final ? "submit-code" : "run-code"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        },
      );
      const data = (await response.json()) as { error?: string; submissionId?: string };
      if (!response.ok) {
        throw new Error(
          data.error === "forbidden"
            ? "You do not have access to run this assignment."
            : data.error === "execution_rate_limit"
              ? "Too many runs. Wait for pending runs to finish and try again."
              : data.error === "attempt_limit_reached"
                ? "You have reached the final submission limit."
                : data.error === "assignment_closed"
                  ? "The final submission deadline has passed."
                  : "We could not queue your code.",
        );
      }
      setStatus("queued");
      setSubmissionId(data.submissionId ?? null);
      if (final)
        setAssignment((current) =>
          current ? { ...current, attemptsUsed: current.attemptsUsed + 1 } : current,
        );
    } catch (reason: unknown) {
      setStatus("idle");
      setError(reason instanceof Error ? reason.message : "We could not queue your code.");
    }
  }

  if (status === "loading" && !assignment) return <p>Loading coding workspace…</p>;
  if (error && !assignment) return <p className="form-error">{error}</p>;
  if (!assignment?.coding)
    return <p className="form-error">This assignment is not a coding problem.</p>;
  const finalClosed =
    Boolean(assignment.dueAt && new Date(assignment.dueAt) <= new Date()) ||
    (assignment.maxAttempts !== null && assignment.attemptsUsed >= assignment.maxAttempts);

  return (
    <>
      <div className="assignment-heading">
        <div>
          <span className="card-label">{assignment.coding.language}</span>
          <h1>{assignment.title}</h1>
        </div>
        {assignment.dueAt && (
          <span className="muted">
            Due {learnerDate(new Date(assignment.dueAt), assignment.timezone)} (
            {assignment.timezone})
          </span>
        )}
      </div>

      <div className="coding-layout">
        <article className="coding-prompt">
          <h2>Problem</h2>
          <p className="coding-statement">{assignment.coding.statementMd}</p>
          <h2>Visible examples</h2>
          {assignment.coding.testCases.length ? (
            <div className="test-case-list">
              {assignment.coding.testCases.map((testCase, index) => (
                <div className="test-case" key={testCase.id}>
                  <strong>Example {index + 1}</strong>
                  <code>{testCase.input || "(no input)"}</code>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No visible examples for this problem.</p>
          )}
        </article>

        <form className="coding-editor" onSubmit={runCode}>
          <label htmlFor="source-code">Your {assignment.coding.language} code</label>
          <textarea
            id="source-code"
            spellCheck={false}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <p>
            {assignment.attemptsUsed} final attempts
            {assignment.maxAttempts !== null
              ? ` of ${assignment.maxAttempts}`
              : " · Unlimited attempts"}
          </p>
          {finalClosed && (
            <p role="status">
              Final submissions are closed. Visible test runs are still available.
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {status === "queued" && (
            <p className="notice">
              Your code is queued for execution. Results will appear here when the worker completes.
            </p>
          )}
          <button className="button" disabled={status === "loading"} type="submit">
            {status === "loading" ? "Queueing…" : "Run visible tests"}
          </button>
          <button
            className="button"
            disabled={status === "loading" || finalClosed}
            type="submit"
            value="FINAL"
          >
            Submit final solution
          </button>
          <p>
            Visible test runs do not use final attempts. Final submissions include hidden tests.
          </p>
          {submissionId && <ExecutionResults key={submissionId} submissionId={submissionId} />}
        </form>
      </div>
    </>
  );
}
