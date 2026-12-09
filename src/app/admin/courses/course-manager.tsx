"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { CatalogEditor } from "../catalog-editor";

type Course = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: string;
  _count: { cohorts: number };
};

export function CourseManager({ courses, canPublish }: { courses: Course[]; canPublish: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fields)),
      });
      if (!response.ok) {
        if (response.status === 409) throw new Error("That course slug is already in use.");
        throw new Error("Could not create the course. Check the fields and your access.");
      }
      form.reset();
      setMessage("Course created as a draft.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the course.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="authoring-form" onSubmit={create}>
        <h2>Create a course</h2>
        <label>
          Title
          <input name="title" required minLength={2} maxLength={160} />
        </label>
        <label>
          Slug
          <input
            name="slug"
            required
            maxLength={80}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            aria-describedby="slug-help"
          />
        </label>
        <p id="slug-help">
          Use lowercase letters, numbers, and hyphens, for example python-foundations.
        </p>
        <label>
          Description
          <textarea name="description" maxLength={5000} />
        </label>
        <button className="button" disabled={busy}>
          Create draft
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <h2>All courses</h2>
      <div className="assignment-list">
        {courses.length ? (
          courses.map((course) => (
            <article className="assignment-row" key={course.id}>
              <div>
                <span className="tag">{course.status}</span>
                <h3>{course.title}</h3>
                <CatalogEditor
                  kind="courses"
                  id={course.id}
                  status={course.status}
                  admin={canPublish}
                  fields={[
                    {
                      name: "title",
                      label: "Title",
                      value: course.title,
                      required: true,
                      maxLength: 160,
                    },
                    {
                      name: "slug",
                      label: "Slug",
                      value: course.slug,
                      required: true,
                      maxLength: 80,
                    },
                    {
                      name: "description",
                      label: "Description",
                      value: course.description ?? "",
                      maxLength: 5000,
                    },
                  ]}
                />
                <p>
                  {course.slug} · {course._count.cohorts} cohorts
                </p>
              </div>
            </article>
          ))
        ) : (
          <p>No courses yet. Create your first course above.</p>
        )}
      </div>
    </>
  );
}
