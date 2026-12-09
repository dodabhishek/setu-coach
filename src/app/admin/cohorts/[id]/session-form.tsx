"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type EditableSession = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  meetUrl: string | null;
  summaryMd: string | null;
};
function localDate(value: string | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function SessionForm({
  cohortId,
  session,
}: {
  cohortId: string;
  session?: EditableSession;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/v1/cohorts/${cohortId}/sessions${session ? `/${session.id}` : ""}`,
        {
          method: session ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: data.get("title"),
            startsAt: new Date(String(data.get("startsAt"))).toISOString(),
            endsAt: new Date(String(data.get("endsAt"))).toISOString(),
            meetUrl: data.get("meetUrl") || undefined,
            summaryMd: data.get("summaryMd"),
            status: session ? undefined : data.get("status"),
          }),
        },
      );
      if (!response.ok)
        throw new Error("Could not save the session. Check its dates and meeting URL.");
      if (!session) form.reset();
      setMessage(session ? "Session updated." : "Session created.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save session.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="authoring-form" onSubmit={submit}>
      <h2>{session ? "Edit session" : "Add a session"}</h2>
      <label>
        Title
        <input name="title" required minLength={2} maxLength={200} defaultValue={session?.title} />
      </label>
      <label>
        Starts (your local time)
        <input
          name="startsAt"
          type="datetime-local"
          required
          defaultValue={localDate(session?.startsAt)}
        />
      </label>
      <label>
        Ends (your local time)
        <input
          name="endsAt"
          type="datetime-local"
          required
          defaultValue={localDate(session?.endsAt)}
        />
      </label>
      <label>
        Meeting URL
        <input name="meetUrl" type="url" defaultValue={session?.meetUrl ?? ""} />
      </label>
      <label>
        Summary
        <textarea name="summaryMd" maxLength={50000} defaultValue={session?.summaryMd ?? ""} />
      </label>
      {!session && (
        <label>
          Status
          <select name="status">
            <option value="DRAFT">Draft</option>
            <option value="SCHEDULED">Scheduled</option>
          </select>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <button className="button" disabled={busy}>
        {busy ? "Saving…" : session ? "Save changes" : "Create session"}
      </button>
    </form>
  );
}
