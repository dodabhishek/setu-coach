"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { CatalogEditor } from "../catalog-editor";
import Link from "next/link";
import { filterCatalog } from "@/lib/cohorts/catalog-filter";
import styles from "../catalog.module.css";
import { DetailDialog } from "@/app/detail-dialog";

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
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const visible = filterCatalog(
    courses,
    query,
    status,
    (course) => `${course.title} ${course.slug} ${course.description ?? ""}`,
  );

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
  async function duplicate(id: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/v1/courses/${id}/duplicate`, { method: "POST" });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not duplicate the course.");
      setMessage("Course duplicated as a draft."); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not duplicate the course."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <section className={styles.summary} aria-label="Course summary">
        <div>
          <span>Total courses</span>
          <strong>{courses.length}</strong>
        </div>
        <div>
          <span>Published</span>
          <strong>{courses.filter((course) => course.status === "PUBLISHED").length}</strong>
        </div>
        <div>
          <span>Drafts</span>
          <strong>{courses.filter((course) => course.status === "DRAFT").length}</strong>
        </div>
      </section>
      <details className={styles.create}>
        <summary>Create a course</summary>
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
      </details>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <h2>All courses</h2>
      <div className={styles.toolbar}>
        <label>
          Search courses
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Title, slug, or description"
          />
        </label>
        <label>
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            {["ALL", "DRAFT", "IN_REVIEW", "PUBLISHED", "ARCHIVED"].map((value) => (
              <option key={value} value={value}>
                {value === "ALL" ? "All statuses" : value.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
        <span role="status">
          {visible.length} of {courses.length} courses
        </span>
      </div>
      <div className={styles.grid}>
        {visible.length ? (
          visible.map((course) => (
            <article className={styles.card} key={course.id}>
              <div>
                <DetailDialog
                  title={course.title}
                  trigger={
                    <>
                      <span className={styles.badge}>{course.status.replaceAll("_", " ")}</span>
                      <h3>{course.title}</h3>
                      <p>{course.description || "No description added yet."}</p>
                      <span className="detail-card-hint">
                        View course details <span aria-hidden="true">↗</span>
                      </span>
                    </>
                  }
                >
                  <p>
                    {course._count.cohorts} cohorts · {course.slug}
                  </p>
                  <p>{course.description || "No description added yet."}</p>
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
                  <Link
                    className="button"
                    href={`/admin/cohorts?course=${encodeURIComponent(course.id)}`}
                  >
                    Manage cohorts →
                  </Link>
                  <Link className="button" href={`/admin/courses/${course.id}` as never}>
                    Open course studio →
                  </Link>
                  <button className="text-button" type="button" disabled={busy} onClick={() => duplicate(course.id)}>
                    Duplicate as draft
                  </button>
                </DetailDialog>
                <div className={styles.cardFooter}>
                  <span>
                    {course._count.cohorts} cohorts · {course.slug}
                  </span>
                  <Link href={`/admin/cohorts?course=${encodeURIComponent(course.id)}`}>
                    Manage cohorts →
                  </Link>
                  <Link href={`/admin/courses/${course.id}` as never}>Open studio →</Link>
                </div>
              </div>
            </article>
          ))
        ) : (
          <div className={styles.empty}>
            <h3>{courses.length ? "No matching courses" : "Build your first learning path"}</h3>
            <p>
              {courses.length
                ? "Try a different search or status."
                : "Create a course draft above, then add a cohort."}
            </p>
            {courses.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setStatus("ALL");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
