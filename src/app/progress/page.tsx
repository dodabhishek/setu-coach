import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { loadLearnerProgress } from "@/lib/progress/load";
import { DetailDialog } from "@/app/detail-dialog";

export const dynamic = "force-dynamic";
export default async function ProgressPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const enrollments = await prisma.cohortEnrollment.findMany({
    where: { userId: user.id, status: "ACTIVE" },
    include: { cohort: { select: { name: true } } },
  });
  const reports = await Promise.all(
    enrollments.map(async (enrollment) => ({
      name: enrollment.cohort.name,
      report: await loadLearnerProgress(enrollment.cohortId, user.id),
    })),
  );
  const availableReports = reports.filter(
    (item): item is { name: string; report: NonNullable<(typeof item)["report"]> } =>
      Boolean(item.report),
  );
  return (
    <main className="dashboard-shell progress-page">
      <Link href="/dashboard">← Dashboard</Link>
      <h1>Your progress</h1>
      <p>
        Attendance and session review use completed classes. Assessment scores use your best final
        attempt per published assignment; missing work counts as zero.
      </p>
      {!availableReports.length && <p>Progress appears after your enrollment is approved.</p>}
      {availableReports.length > 0 && (
        <section aria-labelledby="progress-cards-title">
          <div className="progress-section-heading">
            <div>
              <h2 id="progress-cards-title">Learning progress</h2>
            </div>
            <span className="muted">Select a card to view details</span>
          </div>
          <div className="progress-card-grid">
            {availableReports.map(({ name, report }) => {
              const metrics = [
                ["Attendance", report.metrics.attendancePct],
                ["Session review", report.metrics.watchPct],
                ["Quiz", report.metrics.quizPct],
                ["Coding", report.metrics.codingPct],
              ] as const;
              return (
                <DetailDialog
                  key={report.cohortId}
                  title={`${name} details`}
                  trigger={
                    <article className="progress-summary-card">
                      <div className="progress-summary-top">
                        <span className="card-label">Learning progress</span>
                        <span className={`lms-status${report.eligible ? " is-complete" : ""}`}>
                          {report.eligible ? "Complete" : "In progress"}
                        </span>
                      </div>
                      <h3>{name}</h3>
                      <div className="progress-score">
                        <strong>{report.scorecard.overallPct}%</strong>
                        <span>overall score</span>
                      </div>
                      <div className="progress-metric-grid">
                        {metrics.map(([label, value]) => (
                          <div key={label}>
                            <span>{label}</span>
                            <strong>{value}%</strong>
                          </div>
                        ))}
                      </div>
                      <span className="detail-card-hint">
                        View full scorecard <span aria-hidden="true">→</span>
                      </span>
                    </article>
                  }
                >
                  <p className="progress-dialog-summary">
                    {report.eligible
                      ? "You meet all completion requirements."
                      : "Keep working toward these requirements."}
                  </p>
                  <h3>Score breakdown</h3>
                  <div className="progress-detail-metrics">
                    {metrics.map(([label, value]) => (
                      <div key={label}>
                        <div>
                          <span>{label}</span>
                          <strong>{value}%</strong>
                        </div>
                        <progress aria-label={label} max={100} value={Number(value)} />
                      </div>
                    ))}
                  </div>
                  <h3>Completion requirements</h3>
                  <ul>
                    <li>Attendance: {Number(report.thresholds.attendanceMinPct)}%</li>
                    <li>Session review: {Number(report.thresholds.watchMinPct)}%</li>
                    <li>Quiz: {Number(report.thresholds.quizMinPct)}%</li>
                    <li>Coding: {Number(report.thresholds.codingMinPct)}%</li>
                  </ul>
                  <h3>Recorded attendance</h3>
                  {!report.attendance.length && <p>No attendance recorded yet.</p>}
                  {report.attendance.map((record) => (
                    <article className="assignment-row" key={record.id}>
                      <div>
                        <h4>{record.session.title}</h4>
                        <p>
                          {record.status} · {Number(record.participationPct)}% participation
                        </p>
                        <time>{record.session.startsAt.toISOString()}</time>
                      </div>
                    </article>
                  ))}
                </DetailDialog>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
