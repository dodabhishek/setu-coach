"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function QuestionActions({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function archive() {
    setBusy(true); setError("");
    try { const response = await fetch(`/api/v1/admin/question-bank/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isArchived: true }) }); if (!response.ok) throw new Error("Could not archive question."); router.refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not archive question."); } finally { setBusy(false); }
  }
  return <>{error && <small className="form-error">{error}</small>}<button className="text-button" type="button" disabled={busy} onClick={archive}>{busy ? "Archiving…" : "Archive"}</button></>;
}
