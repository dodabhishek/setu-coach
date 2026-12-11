"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function QuestionBankForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try { const response = await fetch("/api/v1/admin/question-bank", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: data.prompt, type: data.type, options: String(data.options || "").split("\n").map((item) => item.trim()).filter(Boolean), answer: data.answer, explanation: data.explanation || undefined, subject: data.subject || undefined, topic: data.topic || undefined, difficulty: data.difficulty, marks: Number(data.marks || 1), tags: String(data.tags || "").split(",").map((item) => item.trim()).filter(Boolean) }) }); const payload = (await response.json().catch(() => ({}))) as { error?: string }; if (!response.ok) throw new Error(payload.error ?? "Could not create question."); event.currentTarget.reset(); setMessage("Question added to the bank."); router.refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create question."); } finally { setBusy(false); }
  }
  return <details className="create" open><summary>Add question</summary><form className="authoring-form" onSubmit={submit}><label>Prompt<textarea name="prompt" required maxLength={5000} /></label><div className="form-grid"><label>Type<select name="type" defaultValue="SINGLE_CHOICE"><option value="SINGLE_CHOICE">Single choice</option><option value="MULTIPLE_CHOICE">Multiple choice</option><option value="TRUE_FALSE">True / false</option><option value="SHORT_ANSWER">Short answer</option><option value="NUMERICAL">Numerical</option></select></label><label>Difficulty<select name="difficulty" defaultValue="MEDIUM"><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label></div><label>Options <span className="muted">one per line</span><textarea name="options" placeholder="Option A\nOption B" /></label><label>Correct answer<input name="answer" required maxLength={2000} placeholder="Exact answer or option indexes" /></label><div className="form-grid"><label>Subject<input name="subject" maxLength={120} /></label><label>Topic<input name="topic" maxLength={120} /></label></div><div className="form-grid"><label>Marks<input name="marks" type="number" min="1" max="100" defaultValue="1" /></label><label>Tags <span className="muted">comma-separated</span><input name="tags" /></label></div><label>Explanation<textarea name="explanation" maxLength={5000} /></label><button className="button" disabled={busy}>{busy ? "Saving…" : "Add question"}</button>{message && <p role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}</form></details>;
}
