"use client";

import { useEffect, useState } from "react";
import { CodingPage } from "./coding-page";
import { QuizForm } from "./quiz-form";

type AssignmentWorkspaceProps = { assignmentId: string };

export function AssignmentWorkspace({ assignmentId }: AssignmentWorkspaceProps) {
  const [type, setType] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setType(null);
    setError(null);
    fetch(`/api/v1/assignments/${assignmentId}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("This assignment is unavailable.");
        return (await response.json()) as { assignment: { type: string } };
      })
      .then((data) => {
        if (!cancelled) setType(data.assignment.type);
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setError(reason instanceof Error ? reason.message : "We could not load this assignment.");
      });

    return () => {
      cancelled = true;
    };
  }, [assignmentId, reload]);

  if (error)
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
  if (!type) return <p>Loading assignment…</p>;
  if (type === "QUIZ") return <QuizForm assignmentId={assignmentId} />;
  if (type === "CODING") return <CodingPage assignmentId={assignmentId} />;
  return <p className="form-error">This assignment has no learner workspace yet.</p>;
}
