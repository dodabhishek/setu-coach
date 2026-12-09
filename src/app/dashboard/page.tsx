import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { loadLearnerProgress } from "@/lib/progress/load";

export const dynamic = "force-dynamic";

const demoCohorts = [
  {
    title: "Python Foundations",
    detail: "8 weeks · Beginner",
    learners: "24 learners",
    progress: 72,
    accent: "mint",
    status: "In progress",
  },
  {
    title: "Data Analytics Sprint",
    detail: "6 weeks · Intermediate",
    learners: "18 learners",
    progress: 48,
    accent: "amber",
    status: "In progress",
  },
  {
    title: "Frontend Engineering",
    detail: "10 weeks · Intermediate",
    learners: "32 learners",
    progress: 28,
    accent: "blue",
    status: "Starting soon",
  },
  {
    title: "Product Thinking Lab",
    detail: "4 weeks · All levels",
    learners: "16 learners",
    progress: 0,
    accent: "lilac",
    status: "Enrollment open",
  },
  {
    title: "Career Launchpad",
    detail: "12 weeks · Advanced",
    learners: "20 learners",
    progress: 0,
    accent: "peach",
    status: "Enrollment open",
  },
];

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
      <main className="dashboard-shell dashboard-empty-shell">
        <header className="dashboard-header">
          <div>
            <span className="eyebrow">Student overview</span>
            <h1>Good to see you, {user.name.split(" ")[0]}.</h1>
            <p>Choose a learning path and keep your next meaningful step in view.</p>
          </div>
          <div className="dashboard-actions">
            <Link href="/settings" className="icon-link">
              Settings
            </Link>
            <Link href="/notifications" className="icon-link">
              Notifications
            </Link>
          </div>
        </header>
        <section className="overview-banner">
          <div>
            <span className="card-label">Your learning workspace</span>
            <h2>Your next chapter starts with the right cohort.</h2>
            <p>
              Browse the sample paths below. Once your enrollment is approved, your live schedule,
              assignments, and progress will appear here.
            </p>
          </div>
          <div className="overview-stat">
            <strong>5</strong>
            <span>paths to explore</span>
          </div>
        </section>
        <section className="cohort-catalog" aria-labelledby="cohort-catalog-title">
          <div className="section-heading">
            <div>
              <span className="card-label">Sample cohort catalog</span>
              <h2 id="cohort-catalog-title">Find your next focus</h2>
            </div>
            <span className="muted">Local preview</span>
          </div>
          <div className="cohort-card-grid">
            {demoCohorts.map((cohort) => (
              <article className="cohort-preview-card" key={cohort.title}>
                <div className={`cohort-card-art ${cohort.accent}`}>
                  <span>{cohort.title.slice(0, 1)}</span>
                  <small>{cohort.status}</small>
                </div>
                <div className="cohort-card-body">
                  <h3>{cohort.title}</h3>
                  <p>{cohort.detail}</p>
                  <div className="cohort-card-meta">
                    <span>{cohort.learners}</span>
                    <strong>
                      {cohort.progress ? `${cohort.progress}% complete` : "Ready to start"}
                    </strong>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${cohort.progress}%` }} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    );
  }

  const cohortId = enrollment.cohortId;
  const now = new Date();
  const [nextSession, report, assignments, unreadNotifications] = await Promise.all([
    prisma.learningSession.findFirst({
      where: { cohortId, startsAt: { gte: now }, status: { in: ["SCHEDULED", "LIVE"] } },
      orderBy: { startsAt: "asc" },
    }),
    loadLearnerProgress(cohortId, user.id),
    prisma.assignment.findMany({
      where: { cohortId, status: "PUBLISHED" },
      orderBy: { dueAt: "asc" },
      take: 4,
      select: { id: true, title: true, type: true, dueAt: true },
    }),
    prisma.notification.count({ where: { userId: user.id, channel: "IN_APP", readAt: null } }),
  ]);

  const attendancePct = report?.metrics.attendancePct ?? 0;
  const watchPct = report?.metrics.watchPct ?? 0;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <div>
          <span className="eyebrow">{enrollment.cohort.course.title}</span>
          <h1>Good to see you, {user.name.split(" ")[0]}.</h1>
          <p>{enrollment.cohort.name} · Keep your next small step moving.</p>
        </div>
        <div className="dashboard-actions">
          <Link href="/settings" className="icon-link">
            Settings
          </Link>
          <Link href="/progress" className="icon-link">
            Progress
          </Link>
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
