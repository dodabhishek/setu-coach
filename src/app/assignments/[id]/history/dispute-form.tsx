"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function DisputeForm({
  submissionId,
  disputeId,
}: {
  submissionId?: string;
  disputeId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const resolve = Boolean(disputeId);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    setMessage("");
    const payload = resolve
      ? {
          resolution: fields.get("text"),
          score: fields.get("score") ? Number(fields.get("score")) : undefined,
        }
      : { reason: fields.get("text") };
    try {
      const response = await fetch(
        resolve
          ? `/api/v1/disputes/${disputeId}/resolve`
          : `/api/v1/submissions/${submissionId}/disputes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!response.ok)
        throw new Error(
          "Could not save the grade review. Check your text, refresh, and try again.",
        );
      form.reset();
      setMessage(resolve ? "Review resolved." : "Review requested.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save review.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="authoring-form" onSubmit={submit}>
      <label>
        {resolve ? "Resolution" : "Why should this grade be reviewed?"}
        <textarea name="text" required minLength={10} maxLength={5000} />
      </label>
      {resolve && (
        <label>
          Corrected score (optional, leave blank to keep current grade)
          <input name="score" type="number" min={0} max={100} step={0.01} />
        </label>
      )}
      <button className="button" disabled={busy}>
        {busy ? "Saving…" : resolve ? "Resolve review" : "Request grade review"}
      </button>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
