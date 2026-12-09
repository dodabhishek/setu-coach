"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function FeedbackForm({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form).get("body");
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/submissions/${submissionId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (!response.ok)
        throw new Error("Could not publish feedback. Check the text and try again.");
      form.reset();
      setMessage("Feedback published.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not publish feedback.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="authoring-form" onSubmit={submit}>
      <label>
        Feedback for this attempt
        <textarea name="body" required maxLength={10000} />
      </label>
      <button className="button" disabled={busy}>
        {busy ? "Publishing…" : "Publish feedback"}
      </button>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
