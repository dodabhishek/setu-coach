"use client";

import { FormEvent, useState } from "react";

type Cohort = { id: string; name: string; course: { title: string } };
type AssignmentType = "QUIZ" | "CODING";
type Question = { prompt: string; options: string[]; correctIndex: number; explanation: string };
type BankQuestion = { id: string; prompt: string; options: string[]; answer: string; explanation: string };
type TestCase = { input: string; expected: string; isHidden: boolean };
export type AssignmentDraft = {
  id: string;
  type: AssignmentType;
  cohortId: string;
  title: string;
  dueAt: string | null;
  maxAttempts: number | null;
  quiz: { questions: Question[]; timeLimitSec: number | null; feedbackAt: string | null } | null;
  coding: { statementMd: string; starterCode: string; testCases: TestCase[] } | null;
};
function localDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const emptyQuestion = (): Question => ({
  prompt: "",
  options: ["", ""],
  correctIndex: 0,
  explanation: "",
});

const emptyTestCase = (): TestCase => ({ input: "", expected: "", isHidden: false });

function isoDate(value: string) {
  return value ? new Date(value).toISOString() : undefined;
}

export function AuthoringForm({
  cohorts,
  bankQuestions,
  initial,
}: {
  cohorts: Cohort[];
  bankQuestions?: BankQuestion[];
  initial?: AssignmentDraft;
}) {
  const [type, setType] = useState<AssignmentType>(initial?.type ?? "QUIZ");
  const [cohortId, setCohortId] = useState(initial?.cohortId ?? cohorts[0]?.id ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [dueAt, setDueAt] = useState(localDate(initial?.dueAt));
  const [maxAttempts, setMaxAttempts] = useState(initial?.maxAttempts?.toString() ?? "");
  const [questions, setQuestions] = useState<Question[]>(
    initial?.quiz?.questions ?? [emptyQuestion()],
  );
  const [timeLimitSec, setTimeLimitSec] = useState(initial?.quiz?.timeLimitSec?.toString() ?? "");
  const [feedbackAt, setFeedbackAt] = useState(localDate(initial?.quiz?.feedbackAt));
  const [statementMd, setStatementMd] = useState(initial?.coding?.statementMd ?? "");
  const [starterCode, setStarterCode] = useState(
    initial?.coding?.starterCode ?? "# Write your solution here\n",
  );
  const [testCases, setTestCases] = useState<TestCase[]>(
    initial?.coding?.testCases ?? [emptyTestCase()],
  );
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bankQuestionId, setBankQuestionId] = useState("");

  function updateQuestion(index: number, update: Partial<Question>) {
    setQuestions((current) =>
      current.map((question, item) => (item === index ? { ...question, ...update } : question)),
    );
  }

  function updateTestCase(index: number, update: Partial<TestCase>) {
    setTestCases((current) =>
      current.map((testCase, item) => (item === index ? { ...testCase, ...update } : testCase)),
    );
  }

  function addBankQuestion() {
    const bankQuestion = bankQuestions?.find((question) => question.id === bankQuestionId);
    if (!bankQuestion || bankQuestion.options.length < 2) return;
    const numericAnswer = Number(bankQuestion.answer);
    const correctIndex = Number.isInteger(numericAnswer) && numericAnswer >= 0 && numericAnswer < bankQuestion.options.length ? numericAnswer : bankQuestion.options.findIndex((option) => option === bankQuestion.answer);
    if (correctIndex < 0) return;
    setQuestions((current) => [...current, { prompt: bankQuestion.prompt, options: bankQuestion.options, correctIndex, explanation: bankQuestion.explanation }]);
    setBankQuestionId("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCreated(false);
    setSaving(true);

    const payload = {
      cohortId,
      title,
      maxAttempts: maxAttempts ? Number(maxAttempts) : null,
      dueAt: isoDate(dueAt),
      ...(type === "QUIZ"
        ? {
            timeLimitSec: timeLimitSec ? Number(timeLimitSec) : null,
            feedbackAt: isoDate(feedbackAt),
            questions: questions.map((question, sortOrder) => ({ ...question, sortOrder })),
          }
        : {
            statementMd,
            starterCode,
            language: "python",
            testCases: testCases.map((testCase, sortOrder) => ({ ...testCase, sortOrder })),
          }),
    };

    try {
      const response = await fetch(
        initial
          ? `/api/v1/assignments/${initial.id}/edit`
          : `/api/v1/assignments/${type === "QUIZ" ? "quizzes" : "coding"}`,
        {
          method: initial ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(
          body.error === "cohort_unavailable"
            ? "Choose an active cohort."
            : "Please check the assignment fields.",
        );
      }
      setCreated(true);
      if (!initial) setTitle("");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "We could not create the assignment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="authoring-form" onSubmit={submit}>
      {cohorts.length === 0 && (
        <p className="notice">Create a cohort before authoring an assignment.</p>
      )}
      <div className="form-grid">
        <label>
          Assignment type
          <select
            disabled={Boolean(initial)}
            value={type}
            onChange={(event) => setType(event.target.value as AssignmentType)}
          >
            <option value="QUIZ">Quiz</option>
            <option value="CODING">Coding problem</option>
          </select>
        </label>
        <label>
          Cohort
          <select
            disabled={Boolean(initial)}
            required
            value={cohortId}
            onChange={(event) => setCohortId(event.target.value)}
          >
            {cohorts.map((cohort) => (
              <option key={cohort.id} value={cohort.id}>
                {cohort.course.title} · {cohort.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Title
        <input
          required
          minLength={2}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <div className="form-grid">
        <label>
          Due date (optional)
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
          />
        </label>
        <label>
          Max attempts (optional)
          <input
            min={1}
            max={20}
            type="number"
            value={maxAttempts}
            onChange={(event) => setMaxAttempts(event.target.value)}
          />
        </label>
      </div>

      {type === "QUIZ" ? (
        <>
          <div className="form-grid">
            <label>
              Suggested duration in seconds (optional; no enforced timer)
              <input
                min={1}
                type="number"
                value={timeLimitSec}
                onChange={(event) => setTimeLimitSec(event.target.value)}
              />
            </label>
            <label>
              Release feedback at (optional)
              <input
                type="datetime-local"
                value={feedbackAt}
                onChange={(event) => setFeedbackAt(event.target.value)}
              />
            </label>
          </div>
          <div className="authoring-section-heading">
            <h2>Questions</h2>
            <button
              className="text-button"
              type="button"
              onClick={() => setQuestions((current) => [...current, emptyQuestion()])}
            >
              + Add question
            </button>
          </div>
          {bankQuestions?.length ? <div className="question-bank-picker"><select value={bankQuestionId} onChange={(event) => setBankQuestionId(event.target.value)} aria-label="Question bank question"><option value="">Add from question bank…</option>{bankQuestions.map((question) => <option key={question.id} value={question.id}>{question.prompt.slice(0, 100)}</option>)}</select><button className="text-button" type="button" disabled={!bankQuestionId} onClick={addBankQuestion}>Add selected question</button><small>Questions are copied into this quiz as a snapshot.</small></div> : null}
          {questions.map((question, index) => (
            <fieldset className="authoring-card" key={index}>
              <legend>Question {index + 1}</legend>
              <button
                type="button"
                className="text-button"
                disabled={questions.length === 1}
                onClick={() =>
                  setQuestions((current) => current.filter((_, item) => item !== index))
                }
              >
                Remove question
              </button>
              <button
                type="button"
                className="text-button"
                disabled={question.options.length >= 6}
                onClick={() => updateQuestion(index, { options: [...question.options, ""] })}
              >
                Add option
              </button>
              <button
                type="button"
                className="text-button"
                disabled={question.options.length <= 2}
                onClick={() =>
                  updateQuestion(index, {
                    options: question.options.slice(0, -1),
                    correctIndex: Math.min(question.correctIndex, question.options.length - 2),
                  })
                }
              >
                Remove last option
              </button>
              <label>
                Prompt
                <textarea
                  required
                  value={question.prompt}
                  onChange={(event) => updateQuestion(index, { prompt: event.target.value })}
                />
              </label>
              {question.options.map((option, optionIndex) => (
                <div className="option-row" key={optionIndex}>
                  <input
                    required
                    value={option}
                    placeholder={`Option ${optionIndex + 1}`}
                    onChange={(event) =>
                      updateQuestion(index, {
                        options: question.options.map((item, itemIndex) =>
                          itemIndex === optionIndex ? event.target.value : item,
                        ),
                      })
                    }
                  />
                  <label className="correct-option">
                    <input
                      type="radio"
                      name={`correct-${index}`}
                      checked={question.correctIndex === optionIndex}
                      onChange={() => updateQuestion(index, { correctIndex: optionIndex })}
                    />{" "}
                    Correct
                  </label>
                </div>
              ))}
              <label>
                Explanation (optional)
                <textarea
                  value={question.explanation}
                  onChange={(event) => updateQuestion(index, { explanation: event.target.value })}
                />
              </label>
            </fieldset>
          ))}
        </>
      ) : (
        <>
          <label>
            Problem statement
            <textarea
              required
              value={statementMd}
              onChange={(event) => setStatementMd(event.target.value)}
            />
          </label>
          <label>
            Starter code
            <textarea
              required
              value={starterCode}
              onChange={(event) => setStarterCode(event.target.value)}
            />
          </label>
          <div className="authoring-section-heading">
            <h2>Test cases</h2>
            <button
              className="text-button"
              type="button"
              onClick={() => setTestCases((current) => [...current, emptyTestCase()])}
            >
              + Add test case
            </button>
          </div>
          {testCases.map((testCase, index) => (
            <fieldset className="authoring-card" key={index}>
              <legend>Test case {index + 1}</legend>
              <button
                type="button"
                className="text-button"
                disabled={testCases.length === 1}
                onClick={() =>
                  setTestCases((current) => current.filter((_, item) => item !== index))
                }
              >
                Remove test case
              </button>
              <label>
                Input
                <textarea
                  required
                  value={testCase.input}
                  onChange={(event) => updateTestCase(index, { input: event.target.value })}
                />
              </label>
              <label>
                Expected output
                <textarea
                  required
                  value={testCase.expected}
                  onChange={(event) => updateTestCase(index, { expected: event.target.value })}
                />
              </label>
              <label className="correct-option">
                <input
                  type="checkbox"
                  checked={testCase.isHidden}
                  onChange={(event) => updateTestCase(index, { isHidden: event.target.checked })}
                />{" "}
                Hidden test
              </label>
            </fieldset>
          ))}
        </>
      )}
      {error && <p className="form-error">{error}</p>}
      {created && (
        <p className="success-message">
          {initial ? "Draft updated." : "Assignment created as a draft."}
        </p>
      )}
      <button className="button" disabled={saving || cohorts.length === 0} type="submit">
        {saving ? "Saving…" : initial ? "Save draft" : "Create draft"}
      </button>
    </form>
  );
}
