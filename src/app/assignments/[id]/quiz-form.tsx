"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { learnerDate } from "@/lib/learner-date";

type Question = {
  id: string;
  prompt: string;
  options: unknown;
};

type Assignment = {
  id: string;
  title: string;
  type: string;
  dueAt: string | null;
  attemptsUsed: number;
  maxAttempts: number | null;
  timezone: string;
  quiz?: { timeLimitSec: number | null; feedbackAt: string | null; questions: Question[] } | null;
};

type SubmissionResult = {
  score: number;
  correct: number;
  total: number;
  feedback?: Array<{ id: string; correctIndex: number; explanation?: string | null }>;
};

type QuizFormProps = { assignmentId: string };

export function QuizForm({ assignmentId }: QuizFormProps) {
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setAssignment(null);
    setError(null);
    setAnswers({});
    setResult(null);
    fetch(`/api/v1/assignments/${assignmentId}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            response.status === 401
              ? "Please sign in to continue."
              : "This assignment is unavailable.",
          );
        return (await response.json()) as { assignment: Assignment };
      })
      .then((data) => {
        if (!cancelled) setAssignment(data.assignment);
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setError(reason instanceof Error ? reason.message : "We could not load this assignment.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [assignmentId, reload]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignment?.quiz || Object.keys(answers).length !== assignment.quiz.questions.length) {
      setError("Answer every question before submitting.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch(`/api/v1/assignments/${assignmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = (await response.json()) as SubmissionResult & { error?: string };
      if (!response.ok)
        throw new Error(
          data.error === "quiz_closed"
            ? "This quiz is closed."
            : data.error === "attempt_limit_reached"
              ? "You have used all available attempts."
              : data.error === "submission_conflict"
                ? "Another submission was processed. Check your attempt history before trying again."
                : data.error === "invalid_submission"
                  ? "Answer every question using one of the available options."
                  : "We could not submit your answers.",
        );
      setResult(data);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "We could not submit your answers.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p>Loading assessment…</p>;
  if (error && !assignment)
    return (
      <div>
        <p className="form-error" role="alert">
          {error}
        </p>
        <button className="button" onClick={() => setReload((value) => value + 1)}>
          Try again
        </button>
      </div>
    );
  if (!assignment?.quiz) return <p className="form-error">This assignment is not a quiz.</p>;
  const closed = Boolean(assignment.dueAt && new Date(assignment.dueAt) <= new Date());
  const exhausted =
    assignment.maxAttempts !== null && assignment.attemptsUsed >= assignment.maxAttempts;

  return (
    <>
      <div className="assignment-heading">
        <div>
          <h1>{assignment.title}</h1>
          <p>
            {assignment.quiz.questions.length} questions
            {assignment.quiz.timeLimitSec
              ? ` · Suggested duration: ${Math.ceil(assignment.quiz.timeLimitSec / 60)} minutes`
              : ""}
          </p>
        </div>
        {assignment.dueAt && (
          <span className="muted">
            Due {learnerDate(new Date(assignment.dueAt), assignment.timezone)} (
            {assignment.timezone})
          </span>
        )}
      </div>
      <p>
        {assignment.attemptsUsed} final attempts
        {assignment.maxAttempts !== null
          ? ` of ${assignment.maxAttempts}`
          : " · Unlimited attempts"}
      </p>
      {(closed || exhausted) && (
        <p role="status">
          {closed
            ? "The deadline has passed. You can review your attempts below."
            : "All attempts have been used. You can review your results below."}
        </p>
      )}

      {result ? (
        <div className="quiz-result">
          <span className="card-label">Submitted</span>
          <h2>{result.score}%</h2>
          <p>
            You answered {result.correct} of {result.total} questions correctly.
          </p>
          <button className="button" onClick={() => setReload((value) => value + 1)}>
            Refresh attempt availability
          </button>
          {result.feedback?.length ? (
            <div className="quiz-feedback">
              {result.feedback.map((item) => (
                <p key={item.id}>
                  {item.explanation || "Review this question in the lesson materials."}
                </p>
              ))}
            </div>
          ) : (
            <p>
              {assignment.quiz.feedbackAt
                ? `Answer feedback releases ${learnerDate(new Date(assignment.quiz.feedbackAt), assignment.timezone)} (${assignment.timezone}).`
                : "Your coach has not scheduled answer feedback yet."}
            </p>
          )}
        </div>
      ) : (
        <form className="quiz-form" onSubmit={submit}>
          {assignment.quiz.questions.map((question, index) => {
            const options = Array.isArray(question.options) ? question.options : [];
            return (
              <fieldset
                className="quiz-question"
                key={question.id}
                disabled={closed || exhausted || submitting}
              >
                <legend>
                  {index + 1}. {question.prompt}
                </legend>
                {options.map((option, optionIndex) => (
                  <label className="quiz-option" key={`${question.id}-${optionIndex}`}>
                    <input
                      type="radio"
                      name={question.id}
                      checked={answers[question.id] === optionIndex}
                      onChange={() =>
                        setAnswers((current) => ({ ...current, [question.id]: optionIndex }))
                      }
                    />
                    <span>{String(option)}</span>
                  </label>
                ))}
              </fieldset>
            );
          })}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="button"
            disabled={submitting || closed || exhausted || !assignment.quiz.questions.length}
            type="submit"
          >
            {submitting ? "Submitting…" : "Submit quiz"}
          </button>
        </form>
      )}
      <p>
        <Link href={`/assignments/${assignmentId}/history`}>View saved attempts & feedback →</Link>
      </p>
    </>
  );
}
