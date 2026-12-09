"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function PublishAssignment({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function publish() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/assignments/${id}/publish`, { method: "POST" });
      if (!response.ok) throw new Error("Could not publish. Refresh and try again.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not publish.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button className="button" disabled={busy} onClick={publish} aria-label={`Publish ${title}`}>
        {busy ? "Publishing…" : "Publish"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
