import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { learnerDate } from "@/lib/dashboard/load";
import { assessmentState, loadLearnerAssessments } from "@/lib/assessments/learner";
import styles from "./assessments.module.css";
import { DetailDialog } from "@/app/detail-dialog";

export const dynamic = "force-dynamic";

export default async function AssessmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; cohort?: string; state?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/admin/assignments");
  const filters = await searchParams;
  const assignments = await loadLearnerAssessments(user.id);
  const now = new Date();
  const cohorts = [...new Map(assignments.map((item) => [item.cohort.id, item.cohort])).values()];
  const visible = assignments.filter(
    (item) =>
      (!filters.q ||
        `${item.title} ${item.cohort.course.title}`
          .toLowerCase()
          .includes(filters.q.toLowerCase())) &&
      (!filters.type || item.type === filters.type) &&
      (!filters.cohort || item.cohort.id === filters.cohort) &&
      (!filters.state ||
        assessmentState(item.dueAt, item.maxAttempts, item._count.submissions, now) ===
          filters.state),
  );
  return (
    <div className={`dashboard-shell ${styles.page}`}>
      <header>
        <span className="eyebrow">Practice & assessments</span>
        <h1>Your next learning challenge.</h1>
        <p>Quizzes, coding practice, and feedback from your active cohorts.</p>
      </header>
      <form className={styles.filters} role="search">
        <label>
          Find an assessment
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Search by title or course"
            type="search"
          />
        </label>
        <label>
          Type
          <select name="type" defaultValue={filters.type ?? ""}>
            <option value="">All types</option>
            <option value="QUIZ">Quiz</option>
            <option value="CODING">Coding</option>
          </select>
        </label>
        <label>
          Cohort
          <select name="cohort" defaultValue={filters.cohort ?? ""}>
            <option value="">All cohorts</option>
            {cohorts.map((cohort) => (
              <option value={cohort.id} key={cohort.id}>
                {cohort.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="state" defaultValue={filters.state ?? ""}>
            <option value="">All statuses</option>
            {["To do", "Submitted", "Attempts used", "Closed"].map((state) => (
              <option key={state}>{state}</option>
            ))}
          </select>
        </label>
        <button className="button" type="submit">
          Apply filters
        </button>
        <Link href="/assignments">Clear</Link>
      </form>
      <p role="status">
        {visible.length} of {assignments.length} assessments · Times shown in {user.timezone}
      </p>
      <section className={styles.grid} aria-label="Your assessments">
        {visible.map((item) => {
          const latest = item.submissions[0];
          return (
            <article className={styles.card} key={item.id}>
              <DetailDialog
                title={item.title}
                trigger={
                  <>
                    <div className={styles.top}>
                      <span className="tag">{item.type === "QUIZ" ? "Quiz" : "Coding"}</span>
                      <span>
                        {assessmentState(
                          item.dueAt,
                          item.maxAttempts,
                          item._count.submissions,
                          now,
                        )}
                      </span>
                    </div>
                    <p>
                      {item.cohort.course.title} · {item.cohort.name}
                    </p>
                    <h2>{item.title}</h2>
                    <span className="detail-card-hint">View assessment details ↗</span>
                  </>
                }
              >
                <p>
                  {item.cohort.course.title} · {item.cohort.name}
                </p>
                <p>
                  {item.dueAt
                    ? `Due ${learnerDate(item.dueAt, user.timezone)} (${user.timezone})`
                    : "Self-paced · No deadline"}
                </p>
                <p>
                  {item._count.submissions} final attempts
                  {item.maxAttempts !== null ? ` of ${item.maxAttempts}` : " · Unlimited attempts"}
                </p>
                <p>
                  {latest
                    ? `Latest: ${latest.status.toLowerCase().replaceAll("_", " ")}${latest.score !== null ? ` · ${Number(latest.score)}%` : " · Awaiting result"}`
                    : "You haven’t submitted yet."}
                </p>
                <div className={styles.actions}>
                  <Link className="button" href={`/assignments/${item.id}`}>
                    Open assessment →
                  </Link>
                  <Link href={`/assignments/${item.id}/history`}>Attempts & feedback</Link>
                </div>
              </DetailDialog>
            </article>
          );
        })}
      </section>
      {!visible.length && (
        <div className={styles.empty}>
          <h2>{assignments.length ? "No matching assessments" : "You’re all caught up."}</h2>
          <p>
            {assignments.length
              ? "Try another search or clear your filters."
              : "Published assessments will appear here once your cohort enrollment is active."}
          </p>
        </div>
      )}
    </div>
  );
}
