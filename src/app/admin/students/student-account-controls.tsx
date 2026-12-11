"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function StudentAccountControls({ students }: { students: { id: string; name: string; isActive: boolean }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try { const response = await fetch("/api/v1/admin/students", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const payload = (await response.json().catch(() => ({}))) as { error?: string }; if (!response.ok) throw new Error(payload.error === "email_exists" ? "That email is already registered." : "Could not create the student."); event.currentTarget.reset(); setMessage("Student account created as STUDENT."); router.refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create the student."); } finally { setBusy(false); }
  }
  async function toggle(id: string, isActive: boolean) { setBusy(true); setError(""); try { const response = await fetch(`/api/v1/admin/students/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !isActive }) }); if (!response.ok) throw new Error("Could not update account status."); router.refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update account status."); } finally { setBusy(false); } }
  return <><section className="detailPanel student-create"><span className="card-label">Quick create</span><h2>Create student account</h2><form className="student-toolbar" onSubmit={create}><input name="name" required minLength={2} placeholder="Full name" aria-label="Student name" /><input name="email" type="email" required placeholder="Email address" aria-label="Student email" /><input name="password" type="password" required minLength={12} placeholder="Temporary password (12+ characters)" aria-label="Temporary password" /><button className="button" disabled={busy}>{busy ? "Creating…" : "Create student"}</button></form>{message && <p role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}</section><div className="student-account-list">{students.map((student) => <button className="text-button" key={student.id} type="button" disabled={busy} onClick={() => toggle(student.id, student.isActive)}>{student.isActive ? `Deactivate ${student.name}` : `Activate ${student.name}`}</button>)}</div></>;
}
