import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { enrollmentLabels, learnerDate, loadStudentDashboard } from "@/lib/dashboard/load";
import styles from "./dashboard.module.css";
import { CohortCardLink } from "./cohort-card-link";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ cohort?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/admin");
  const { cohort } = await searchParams;
  if (Array.isArray(cohort)) notFound();
  const { enrollments, selected, nextSession, assignments, report } = await loadStudentDashboard(
    user.id,
    cohort,
  );
  if (cohort && !selected) notFound();
  const activeCount = enrollments.filter((item) => item.status === "ACTIVE").length;
  const waitingCount = enrollments.filter((item) =>
    ["PENDING", "WAITLISTED"].includes(item.status),
  ).length;
  const hasAccess = selected?.status === "ACTIVE";
  const date = (value: Date) => learnerDate(value, user.timezone);

  return (
    <div className={`dashboard-shell ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <span className="eyebrow">My learning</span>
          <h1>Welcome back, {user.name.split(" ")[0]}.</h1>
          <p>Your cohorts, live classes, and next learning steps.</p>
        </div>
        <Link className={styles.secondaryLink} href="/sessions">
          View class schedule <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <section className={styles.stats} aria-label="Enrollment summary">
        <div>
          <span>My cohorts</span>
          <strong>{enrollments.length}</strong>
        </div>
        <div>
          <span>Active enrollments</span>
          <strong>{activeCount}</strong>
        </div>
        <div>
          <span>Awaiting access</span>
          <strong>{waitingCount}</strong>
        </div>
      </section>

      <section aria-labelledby="cohorts-title">
        <div className={styles.sectionHeading}>
          <h2 id="cohorts-title">Your learning paths</h2>
          <span>Select a cohort to view its workspace</span>
        </div>
        {enrollments.length ? (
          <div className={styles.cohorts}>
            {enrollments.map((enrollment, index) => (
              <CohortCardLink
                href={`/dashboard?cohort=${encodeURIComponent(enrollment.cohortId)}${enrollment.status === "ACTIVE" ? "#selected-cohort" : ""}`}
                className={`${styles.cohort} ${selected?.id === enrollment.id ? styles.selected : ""}`}
                aria-current={selected?.id === enrollment.id ? "true" : undefined}
                key={enrollment.id}
              >
                <div className={styles.cardTop}>
                  <span
                    className={`${styles.courseIcon} ${styles[`tone${index % 3}`]}`}
                    aria-hidden="true"
                  >
                    {enrollment.cohort.course.title.slice(0, 1)}
                  </span>
                  <span className={styles.badge}>{enrollmentLabels[enrollment.status]}</span>
                </div>
                <h3>{enrollment.cohort.course.title}</h3>
                <p>{enrollment.cohort.name}</p>
                <span className={styles.dateRange}>Starts {date(enrollment.cohort.startDate)}</span>
                <span className={styles.cardAction}>
                  {enrollment.status === "ACTIVE"
                    ? "Open learning workspace"
                    : "View enrollment status"}{" "}
                  <span aria-hidden="true">→</span>
                </span>
              </CohortCardLink>
            ))}
          </div>
        ) : (
          <div className={styles.empty}>
            <h3>Your learning journey starts here.</h3>
            <p>
              You don’t have any published cohort enrollments yet. Your coach can invite you and
              approve your access.
            </p>
            <Link href="/notifications" className={styles.secondaryLink}>
              Check your notifications
            </Link>
          </div>
        )}
      </section>

      {selected && (
        <section
          id="selected-cohort"
          className={styles.workspace}
          aria-labelledby="workspace-title"
          tabIndex={-1}
        >
          <div className={styles.sectionHeading}>
            <div>
              <span className="eyebrow">Selected cohort</span>
              <h2 id="workspace-title">{selected.cohort.name}</h2>
            </div>
            <span>{enrollmentLabels[selected.status]}</span>
          </div>
          {!hasAccess ? (
            <div className={styles.empty} role="status">
              <h3>{enrollmentLabels[selected.status]}</h3>
              <p>
                {selected.status === "COMPLETED"
                  ? "This enrollment is complete. Your achievements are available in your certificate library."
                  : "Classes, assessments, and progress are available only while your enrollment is active. Contact your coach for access."}
              </p>
              {selected.status === "COMPLETED" && (
                <Link href="/certificates" className={styles.secondaryLink}>
                  View certificates
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className={styles.workspaceGrid}>
                <article className={styles.liveCard}>
                  <span className="card-label">
                    {nextSession?.status === "LIVE" ? "Live now" : "Next live class"}
                  </span>
                  <h3>{nextSession?.title ?? "No upcoming classes"}</h3>
                  <p>
                    {nextSession
                      ? date(nextSession.startsAt)
                      : "Your coach’s next scheduled class will appear here."}
                  </p>
                  {nextSession && (
                    <Link className={styles.lightLink} href={`/sessions/${nextSession.id}`}>
                      View class details <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </article>
                <article className={styles.progressCard}>
                  <h3>Your learning scorecard</h3>
                  {report ? (
                    <>
                      <div className={styles.score}>
                        <strong>{report.scorecard.overallPct}%</strong>
                        <span>Weighted score · not course completion</span>
                      </div>
                      {[
                        ["Attendance", report.metrics.attendancePct],
                        ["Session review", report.metrics.watchPct],
                        ["Quiz score", report.metrics.quizPct],
                        ["Coding score", report.metrics.codingPct],
                      ].map(([label, value]) => (
                        <div className={styles.metric} key={label}>
                          <div>
                            <span>{label}</span>
                            <strong>{value}%</strong>
                          </div>
                          <progress aria-label={String(label)} max={100} value={Number(value)} />
                        </div>
                      ))}
                      <Link href="/progress" className={styles.secondaryLink}>
                        View full progress →
                      </Link>
                    </>
                  ) : (
                    <p>Your scorecard is not available yet.</p>
                  )}
                </article>
              </div>
              <section className={styles.assessments} aria-labelledby="work-title">
                <div className={styles.sectionHeading}>
                  <h3 id="work-title">Assessments & practice</h3>
                  <span>{assignments.length} shown</span>
                </div>
                {assignments.length ? (
                  assignments.map((assignment) => {
                    const submission = assignment.submissions[0];
                    return (
                      <Link
                        className={styles.assignment}
                        href={`/assignments/${assignment.id}`}
                        key={assignment.id}
                      >
                        <div>
                          <span className="tag">{assignment.type}</span>
                          <h4>{assignment.title}</h4>
                          <span>
                            {assignment.dueAt ? `Due ${date(assignment.dueAt)}` : "Self-paced"}
                          </span>
                        </div>
                        <span className={styles.submission}>
                          {submission
                            ? `${submission.status.replaceAll("_", " ")}${submission.score !== null ? ` · ${Number(submission.score)}%` : ""}`
                            : "Not submitted"}
                          <span aria-hidden="true"> ↗</span>
                        </span>
                      </Link>
                    );
                  })
                ) : (
                  <p>No published assessments yet. Your coach will add practice here.</p>
                )}
              </section>
            </>
          )}
        </section>
      )}
      <p className={styles.timezone}>
        Times shown in {user.timezone}. <Link href="/settings">Change timezone</Link>
      </p>
    </div>
  );
}
