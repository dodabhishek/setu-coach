import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { loadLearnerProgress } from "@/lib/progress/load";
import { ProgressConfig } from "./progress-config";
import { CertificateControls } from "./certificate-controls";

export const dynamic = "force-dynamic";
export default async function CohortProgressPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const actor = await getCurrentUser();
  if (!actor || !["SUPER_ADMIN", "COACH", "TA"].includes(actor.role))
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
      </main>
    );
  const { id } = await params;
  const cohort = await prisma.cohort.findUnique({
    where: { id },
    include: { scorecardConfig: true, completionConfig: true },
  });
  if (!cohort) notFound();
  const requested = Number((await searchParams).page ?? 1);
  const page = Number.isInteger(requested) && requested > 0 && requested <= 10000 ? requested : 1;
  const enrollments = await prisma.cohortEnrollment.findMany({
    where: { cohortId: id, status: "ACTIVE" },
    orderBy: { id: "asc" },
    skip: (page - 1) * 20,
    take: 21,
    select: { userId: true, user: { select: { name: true, email: true } } },
  });
  const reports = await Promise.all(
    enrollments.slice(0, 20).map(async (enrollment) => ({
      ...enrollment,
      report: await loadLearnerProgress(id, enrollment.userId),
      certificate: await prisma.certificate.findUnique({
        where: { userId_cohortId: { userId: enrollment.userId, cohortId: id } },
        select: { id: true, status: true, verificationId: true },
      }),
    })),
  );
  return (
    <main className="dashboard-shell">
      <Link href={`/admin/cohorts/${id}`}>← Cohort</Link>
      <section className="dashboard-section">
        <h1>{cohort.name}: learner progress</h1>
        <p>
          Below-target labels compare current progress with the cohort completion thresholds. They
          are a prompt to check in with a learner, not a prediction.
        </p>
        {actor.role !== "TA" && (
          <ProgressConfig
            cohortId={id}
            weights={{
              attendanceWeight: cohort.scorecardConfig?.attendanceWeight ?? 25,
              watchWeight: cohort.scorecardConfig?.watchWeight ?? 25,
              quizWeight: cohort.scorecardConfig?.quizWeight ?? 25,
              codingWeight: cohort.scorecardConfig?.codingWeight ?? 25,
            }}
            thresholds={{
              attendancePct: Number(cohort.completionConfig?.attendanceMinPct ?? 80),
              watchPct: Number(cohort.completionConfig?.watchMinPct ?? 80),
              quizPct: Number(cohort.completionConfig?.quizMinPct ?? 60),
              codingPct: Number(cohort.completionConfig?.codingMinPct ?? 60),
            }}
          />
        )}
        <h2>Active learners</h2>
        {!reports.length && <p>No active learners on this page.</p>}
        {reports.map(
          ({ userId, user, report, certificate }) =>
            report && (
              <article key={userId} className="authoring-card">
                <h3>{user.name}</h3>
                {actor.role !== "TA" && (
                  <CertificateControls
                    cohortId={id}
                    userId={userId}
                    eligible={report.eligible}
                    admin={actor.role === "SUPER_ADMIN"}
                    certificate={certificate}
                  />
                )}
                <p>{user.email}</p>
                <p>
                  {report.eligible
                    ? "Meets current completion thresholds"
                    : "Below completion target — check in"}{" "}
                  · Overall: {report.scorecard.overallPct}%
                </p>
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
              </article>
            ),
        )}
        <nav className="dashboard-actions" aria-label="Learner pages">
          {page > 1 && (
            <Link href={`/admin/cohorts/${id}/progress?page=${page - 1}`}>Previous</Link>
          )}
          {enrollments.length > 20 && (
            <Link href={`/admin/cohorts/${id}/progress?page=${page + 1}`}>Next</Link>
          )}
        </nav>
      </section>
    </main>
  );
}
