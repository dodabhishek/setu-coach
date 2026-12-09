"use client";

import Link from "next/link";
import { useState } from "react";
import { filterCatalog } from "@/lib/cohorts/catalog-filter";
import styles from "../catalog.module.css";
import { DetailDialog } from "@/app/detail-dialog";

type Cohort = {
  id: string;
  name: string;
  status: string;
  courseId: string;
  courseTitle: string;
  dates: string;
  occupied: number;
  capacity: number | null;
  learners: number;
  sessions: number;
};

export function CohortList({
  cohorts,
  courses,
  initialCourse = "ALL",
}: {
  cohorts: Cohort[];
  courses: { id: string; title: string }[];
  initialCourse?: string;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [courseId, setCourseId] = useState(initialCourse);
  const matching = filterCatalog(
    cohorts,
    query,
    status,
    (cohort) => `${cohort.name} ${cohort.courseTitle}`,
  );
  const visible = matching.filter((cohort) => courseId === "ALL" || cohort.courseId === courseId);
  return (
    <section aria-label="Cohort catalog">
      <div className={styles.toolbar}>
        <label>
          Search cohorts
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cohort or course name"
          />
        </label>
        <label>
          Course
          <select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
            <option value="ALL">All courses</option>
            {courses.map((course) => (
              <option value={course.id} key={course.id}>
                {course.title}
              </option>
            ))}
          </select>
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
          {visible.length} of {cohorts.length} cohorts
        </span>
      </div>
      <div className={styles.grid}>
        {visible.map((cohort) => (
          <article className={styles.card} key={cohort.id}>
            <DetailDialog
              title={cohort.name}
              trigger={
                <>
                  <span className={styles.badge}>{cohort.status.replaceAll("_", " ")}</span>
                  <h3>{cohort.name}</h3>
                  <p>{cohort.courseTitle}</p>
                  <p>{cohort.dates}</p>
                  <span className="detail-card-hint">
                    View cohort details <span aria-hidden="true">↗</span>
                  </span>
                </>
              }
            >
              <p>
                {cohort.courseTitle} · {cohort.dates}
              </p>
              <p>
                <strong>{cohort.learners}</strong> enrolled · <strong>{cohort.sessions}</strong>{" "}
                sessions
              </p>
              <p>
                {cohort.capacity === null
                  ? "Unlimited capacity"
                  : `${cohort.occupied} of ${cohort.capacity} places reserved`}
              </p>
              <Link className="button" href={`/admin/cohorts/${cohort.id}`}>
                Open cohort workspace →
              </Link>
            </DetailDialog>
            <div className={styles.cardFooter}>
              <span>Active and pending learners reserve places</span>
              <Link href={`/admin/cohorts/${cohort.id}`}>Manage cohort →</Link>
            </div>
          </article>
        ))}
      </div>
      {!visible.length && (
        <div className={styles.empty}>
          <h3>{cohorts.length ? "No matching cohorts" : "No cohorts yet"}</h3>
          <p>
            {cohorts.length
              ? "Change the search, course, or status filter."
              : "Create a cohort to schedule classes and invite learners."}
          </p>
          {cohorts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatus("ALL");
                setCourseId("ALL");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </section>
  );
}
