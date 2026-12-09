"use client";

import { FormEvent, useEffect, useState } from "react";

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
  quiz?: { timeLimitSec: number | null; questions: Question[] } | null;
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

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/assignments/${assignmentId}`)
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
  }, [assignmentId]);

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
  if (error && !assignment) return <p className="form-error">{error}</p>;
  if (!assignment?.quiz) return <p className="form-error">This assignment is not a quiz.</p>;

  return (
    <>
      <div className="assignment-heading">
        <div>
          <h1>{assignment.title}</h1>
          <p>
            {assignment.quiz.questions.length} questions
            {assignment.quiz.timeLimitSec
              ? ` · ${Math.ceil(assignment.quiz.timeLimitSec / 60)} minute limit`
              : ""}
          </p>
        </div>
        {assignment.dueAt && (
          <span className="muted">Due {new Date(assignment.dueAt).toLocaleDateString()}</span>
        )}
      </div>

      {result ? (
        <div className="quiz-result">
          <span className="card-label">Submitted</span>
          <h2>{result.score}%</h2>
          <p>
            You answered {result.correct} of {result.total} questions correctly.
          </p>
          {result.feedback?.length ? (
            <div className="quiz-feedback">
              {result.feedback.map((item) => (
                <p key={item.id}>
                  {item.explanation || "Review this question in the lesson materials."}
                </p>
              ))}
            </div>
          ) : (
            <p>Answer feedback will be available after the release time.</p>
          )}
        </div>
      ) : (
        <form className="quiz-form" onSubmit={submit}>
          {assignment.quiz.questions.map((question, index) => {
            const options = Array.isArray(question.options) ? question.options : [];
            return (
              <fieldset className="quiz-question" key={question.id}>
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
          {error && <p className="form-error">{error}</p>}
          <button className="button" disabled={submitting} type="submit">
            {submitting ? "Submitting…" : "Submit quiz"}
          </button>
        </form>
      )}
    </>
  );
}
