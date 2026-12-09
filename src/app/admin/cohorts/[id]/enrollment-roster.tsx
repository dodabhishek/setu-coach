"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { EnrollmentStatus } from "@prisma/client";
import { canChangeEnrollment } from "@/lib/enrollment/transitions";
import { filterCatalog } from "@/lib/cohorts/catalog-filter";
import styles from "../../catalog.module.css";

type Enrollment = { id: string; status: EnrollmentStatus; user: { name: string; email: string } };

export function EnrollmentRoster({
  cohortId,
  enrollments,
  canManage,
}: {
  cohortId: string;
  enrollments: Enrollment[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const visible = filterCatalog(
    enrollments,
    query,
    status,
    (item) => `${item.user.name} ${item.user.email}`,
  );
  async function change(id: string, status: EnrollmentStatus) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/v1/cohorts/${cohortId}/enrollments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(
          body.error === "cohort_full"
            ? "This cohort is full. Free a place before approving another learner."
            : "Could not update enrollment. Refresh and try again.",
        );
      }
      setMessage("Enrollment updated.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update enrollment.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Learners</h2>
      <div className={styles.toolbar}>
        <label>
          Find a learner
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name or email"
          />
        </label>
        <label>
          Enrollment status
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            {["ALL", "PENDING", "ACTIVE", "WAITLISTED", "SUSPENDED", "WITHDRAWN", "COMPLETED"].map(
              (value) => (
                <option value={value} key={value}>
                  {value === "ALL" ? "All enrollments" : value}
                </option>
              ),
            )}
          </select>
        </label>
        <span role="status">
          {visible.length} of {enrollments.length} learners
        </span>
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {!enrollments.length && <p>No learners enrolled yet.</p>}
      {enrollments.length > 0 && !visible.length && <p>No learners match your filters.</p>}
      {visible.map((enrollment) => (
        <article key={enrollment.id} className="assignment-row">
          <div>
            <h3>{enrollment.user.name}</h3>
            <p>
              {enrollment.user.email} · {enrollment.status}
            </p>
          </div>
          {canManage && (
            <div className="dashboard-actions">
              {(["ACTIVE", "SUSPENDED", "WITHDRAWN"] as const)
                .filter((status) => canChangeEnrollment(enrollment.status, status))
                .map((status) => (
                  <button
                    key={status}
                    className="text-button"
                    disabled={busy}
                    onClick={() => change(enrollment.id, status)}
                  >
                    {status === "ACTIVE"
                      ? "Approve access"
                      : status === "SUSPENDED"
                        ? "Suspend access"
                        : "Withdraw"}
                    <span className="sr-only"> {enrollment.user.name}</span>
                  </button>
                ))}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
