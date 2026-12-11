"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function EnrollmentControls({ students, courses }: { students: { id: string; name: string; email: string }[]; courses: { id: string; title: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function grant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/v1/admin/enrollments/complimentary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not grant access.");
      setMessage("Complimentary access granted without creating an order."); event.currentTarget.reset(); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not grant access."); }
    finally { setBusy(false); }
  }
  return <section className="detailPanel enrollment-grant"><span className="card-label">Manual access</span><h2>Grant complimentary enrollment</h2><form className="student-toolbar" onSubmit={grant}><select name="userId" required aria-label="Student"><option value="">Select student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.email}</option>)}</select><select name="courseId" required aria-label="Course"><option value="">Select published course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select><button className="button" disabled={busy}>{busy ? "Granting…" : "Grant access"}</button></form>{message && <p role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}</section>;
}
