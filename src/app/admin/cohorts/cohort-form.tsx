"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function CohortForm({ courses }: { courses: { id: string; title: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/cohorts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: data.get("courseId"),
          name: data.get("name"),
          startDate: new Date(String(data.get("startDate"))).toISOString(),
          endDate: new Date(String(data.get("endDate"))).toISOString(),
          capacity: data.get("capacity") ? Number(data.get("capacity")) : null,
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(
          body.error === "course_unavailable"
            ? "This course is unavailable. Refresh and choose an available course."
            : response.status === 409
              ? "The catalog changed. Refresh before trying again."
              : "Could not create the cohort. Check that the end date follows the start and capacity is positive.",
        );
      }
      const body = (await response.json()) as { cohort: { id: string } };
      router.push(`/admin/cohorts/${body.cohort.id}`);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create cohort.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="authoring-form" onSubmit={submit}>
      <h2>Create a cohort</h2>
      {!courses.length && <p>Create an available course in the course catalog first.</p>}
      <label>
        Course
        <select name="courseId" required>
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Name
        <input name="name" required minLength={2} maxLength={160} />
      </label>
      <label>
        Starts (your local time)
        <input name="startDate" type="datetime-local" required />
      </label>
      <label>
        Ends (your local time)
        <input name="endDate" type="datetime-local" required />
      </label>
      <label>
        Capacity (optional)
        <input name="capacity" type="number" min={1} max={10000} />
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <button className="button" disabled={busy || !courses.length}>
        {busy ? "Creating…" : "Create cohort"}
      </button>
    </form>
  );
}
