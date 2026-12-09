"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SessionStatus } from "@prisma/client";
import { sessionTransitions } from "@/lib/cohorts/session-lifecycle";

export function SessionActions({
  cohortId,
  id,
  status,
}: {
  cohortId: string;
  id: string;
  status: SessionStatus;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function update(nextStatus: SessionStatus) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/cohorts/${cohortId}/sessions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) throw new Error("Could not update the session. Refresh and try again.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update session.");
    } finally {
      setBusy(false);
    }
  }
  const labels = {
    SCHEDULED: "Schedule",
    LIVE: "Start class",
    COMPLETED: "Mark completed",
    CANCELLED: "Cancel class",
    DRAFT: "Draft",
  };
  return (
    <div>
      {sessionTransitions[status].map((next) => (
        <button
          type="button"
          key={next}
          className="text-button"
          disabled={busy}
          onClick={() => update(next)}
        >
          {labels[next]}
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
