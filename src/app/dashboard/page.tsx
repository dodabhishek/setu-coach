import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";

export const dynamic = "force-dynamic";

function percentage(value: number, total: number) {
  return total === 0 ? 0 : Math.round((value / total) * 100);
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <main className="shell">
        <section className="empty-state">
          <span className="eyebrow">SetuCoach</span>
          <h1>Your learning hub is waiting.</h1>
          <p>Sign in to see your cohort schedule, progress, assessments, and notifications.</p>
          <Link className="button" href="/">
            Return home
          </Link>
        </section>
      </main>
    );
  }

  const enrollment = await prisma.cohortEnrollment.findFirst({
    where: { userId: user.id, status: { in: ["ACTIVE", "PENDING"] } },
    orderBy: { createdAt: "desc" },
    include: { cohort: { include: { course: true } } },
  });

  if (!enrollment) {
    return (
      <main className="shell">
        <section className="empty-state">
          <span className="eyebrow">Welcome, {user.name}</span>
          <h1>Your cohort access is being prepared.</h1>
          <p>
            Once your enrollment is approved, your live schedule and learning workspace will appear
            here.
          </p>
        </section>
      </main>
    );
  }

  const cohortId = enrollment.cohortId;
  const now = new Date();
  const [nextSession, sessions, attendance, completedSessions, assignments, unreadNotifications] =
    await Promise.all([
      prisma.learningSession.findFirst({
        where: { cohortId, startsAt: { gte: now }, status: { in: ["SCHEDULED", "LIVE"] } },
        orderBy: { startsAt: "asc" },
      }),
      prisma.learningSession.count({ where: { cohortId } }),
      prisma.attendanceRecord.findMany({
        where: { session: { cohortId }, userId: user.id },
        select: { participationPct: true },
      }),
      prisma.sessionProgress.count({
        where: { session: { cohortId }, userId: user.id, completed: true },
      }),
      prisma.assignment.findMany({
        where: { cohortId, status: "PUBLISHED" },
        orderBy: { dueAt: "asc" },
        take: 4,
        select: { id: true, title: true, type: true, dueAt: true },
      }),
      prisma.notification.count({ where: { userId: user.id, channel: "IN_APP", readAt: null } }),
    ]);

  const attendancePct = attendance.length
    ? Math.round(
        attendance.reduce((sum, item) => sum + Number(item.participationPct), 0) /
          attendance.length,
      )
    : 0;
  const watchPct = percentage(completedSessions, sessions);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <span className="eyebrow">{enrollment.cohort.course.title}</span>
          <h1>Good to see you, {user.name.split(" ")[0]}.</h1>
          <p>{enrollment.cohort.name} · Keep your next small step moving.</p>
        </div>
        <div className="dashboard-actions">
          <Link href="/certificates" className="icon-link">
            Certificates
          </Link>
          <Link href="/sessions" className="icon-link">
            All classes
          </Link>
          <Link href="/notifications" className="icon-link" aria-label="Notifications">
            Notifications{unreadNotifications > 0 ? ` (${unreadNotifications})` : ""}
          </Link>
        </div>
      </header>

      {enrollment.status === "PENDING" && (
        <div className="notice">
          Your enrollment is pending verification. Learning access will unlock after onboarding is
          complete.
        </div>
      )}

      <section className="dashboard-grid dashboard-grid-main">
        <article className="dashboard-card next-class">
          <span className="card-label">Next live class</span>
          {nextSession ? (
            <>
              <h2>{nextSession.title}</h2>
              <p>
                {nextSession.startsAt.toLocaleString([], {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
              {nextSession.meetUrl && enrollment.status === "ACTIVE" && (
                <a className="button" href={nextSession.meetUrl}>
                  Join Google Meet
                </a>
              )}
            </>
          ) : (
            <>
              <h2>You’re caught up.</h2>
              <p>Your next live class will appear here when it is scheduled.</p>
            </>
          )}
        </article>
        <article className="dashboard-card">
          <span className="card-label">Your progress</span>
          <div className="metric-row">
            <strong>{attendancePct}%</strong>
            <span>attendance</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${attendancePct}%` }} />
          </div>
          <div className="metric-row">
            <strong>{watchPct}%</strong>
            <span>session review</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${watchPct}%` }} />
          </div>
        </article>
      </section>

      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <span className="card-label">Keep moving</span>
            <h2>Upcoming work</h2>
          </div>
          <span className="muted">{assignments.length} visible</span>
        </div>
        <div className="assignment-list">
          {assignments.length ? (
            assignments.map((assignment) => (
              <Link
                className="assignment-row"
                href={`/assignments/${assignment.id}`}
                key={assignment.id}
              >
                <div>
                  <span className="tag">{assignment.type}</span>
                  <h3>{assignment.title}</h3>
                </div>
                <span className="muted">
                  {assignment.dueAt ? `Due ${assignment.dueAt.toLocaleDateString()}` : "Self-paced"}
                </span>
              </Link>
            ))
          ) : (
            <p>No published assignments yet.</p>
          )}
        </div>
      </section>
    </main>
  );
}
