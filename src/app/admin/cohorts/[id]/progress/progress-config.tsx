"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function ProgressConfig({
  cohortId,
  weights,
  thresholds,
}: {
  cohortId: string;
  weights: Record<string, number>;
  thresholds: Record<string, number>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function save(event: FormEvent<HTMLFormElement>, type: "scorecard" | "completion") {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const data = Object.fromEntries(
      Array.from(new FormData(event.currentTarget), ([key, value]) => [key, Number(value)]),
    );
    if (
      type === "scorecard" &&
      Object.values(data).reduce((sum, value) => sum + value, 0) !== 100
    ) {
      setError("Score weights must total 100%.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch(`/api/v1/cohorts/${cohortId}/${type}/config`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok)
        throw new Error("Could not save configuration. Check values and your access.");
      setMessage("Configuration saved.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save configuration.");
    } finally {
      setBusy(false);
    }
  }
  const labels: Record<string, string> = {
    attendanceWeight: "Attendance weight",
    watchWeight: "Session review weight",
    quizWeight: "Quiz weight",
    codingWeight: "Coding weight",
    attendancePct: "Minimum attendance",
    watchPct: "Minimum session review",
    quizPct: "Minimum quiz score",
    codingPct: "Minimum coding score",
  };
  return (
    <details>
      <summary>Configure scoring and completion</summary>
      {(
        [
          { type: "scorecard", values: weights },
          { type: "completion", values: thresholds },
        ] as const
      ).map(({ type, values }) => (
        <form className="authoring-form" key={type} onSubmit={(event) => save(event, type)}>
          <h2>{type === "scorecard" ? "Score weights (total 100%)" : "Completion thresholds"}</h2>
          {Object.entries(values).map(([key, value]) => (
            <label key={key}>
              {labels[key]} (%)
              <input
                name={key}
                type="number"
                min={0}
                max={100}
                required
                step={type === "scorecard" ? 1 : 0.01}
                defaultValue={value}
              />
            </label>
          ))}
          <button className="button" disabled={busy}>
            Save {type === "scorecard" ? "weights" : "thresholds"}
          </button>
        </form>
      ))}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
