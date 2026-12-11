"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function AnnouncementForm() {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setBusy(true); setMessage(""); setError(""); try { const response = await fetch("/api/v1/admin/announcements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); const payload = (await response.json().catch(() => ({}))) as { recipients?: number; error?: string }; if (!response.ok) throw new Error(payload.error ?? "Could not broadcast announcement."); setMessage(`Announcement sent to ${payload.recipients ?? 0} active students.`); event.currentTarget.reset(); router.refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not broadcast announcement."); } finally { setBusy(false); } }
  return <section className="detailPanel announcement-compose"><span className="card-label">New announcement</span><h2>Platform-wide update</h2><form className="authoring-form" onSubmit={submit}><label>Title<input name="title" required maxLength={200} /></label><label>Message<textarea name="body" required maxLength={10000} rows={6} /></label><button className="button" disabled={busy}>{busy ? "Sending…" : "Send to active students"}</button></form>{message && <p role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}</section>;
}
