"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export function InviteForm({ cohortId }: { cohortId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/v1/cohorts/${cohortId}/enrollments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (!response.ok)
        throw new Error(
          response.status === 409
            ? "This learner may already be enrolled. Refresh the roster before retrying."
            : "Could not invite learner. Check email delivery configuration and fields.",
        );
      const body = (await response.json()) as { enrollment: { status: string } };
      form.reset();
      setMessage(
        body.enrollment.status === "WAITLISTED"
          ? "Learner waitlisted because this cohort is full."
          : "Learner added as pending. Approve access from the roster when ready.",
      );
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not invite learner.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="authoring-form" onSubmit={submit}>
      <h2>Invite learner</h2>
      <p>An account setup email is queued. Existing profiles and account roles are preserved.</p>
      <label>
        Full name
        <input name="name" required minLength={2} maxLength={120} />
      </label>
      <label>
        Email
        <input name="email" type="email" required maxLength={320} />
      </label>
      <button className="button" disabled={busy}>
        {busy ? "Inviting…" : "Invite learner"}
      </button>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
