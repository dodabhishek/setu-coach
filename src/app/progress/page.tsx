import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { loadLearnerProgress } from "@/lib/progress/load";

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
  return (
    <main className="dashboard-shell">
      <Link href="/dashboard">← Dashboard</Link>
      <h1>Your progress</h1>
      <p>
        Attendance and session review use completed classes. Assessment scores use your best final
        attempt per published assignment; missing work counts as zero.
      </p>
      {!reports.length && <p>Progress appears after your enrollment is approved.</p>}
      {reports.map(
        ({ name, report }) =>
          report && (
            <section className="dashboard-section" key={report.cohortId}>
              <h2>{name}</h2>
              <p>Overall score: {report.scorecard.overallPct}%</p>
              <dl>
                <dt>Attendance</dt>
                <dd>{report.metrics.attendancePct}%</dd>
                <dt>Session review</dt>
                <dd>{report.metrics.watchPct}%</dd>
                <dt>Quiz</dt>
                <dd>{report.metrics.quizPct}%</dd>
                <dt>Coding</dt>
                <dd>{report.metrics.codingPct}%</dd>
              </dl>
              <h3>Completion requirements</h3>
              <p>
                {report.eligible
                  ? "You meet all completion requirements."
                  : "Keep working toward these requirements."}
              </p>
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
            </section>
          ),
      )}
    </main>
  );
}
