import Link from "next/link";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import styles from "./catalog.module.css";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  const staffRoles: Role[] = [Role.SUPER_ADMIN, Role.COACH, Role.TA];
  if (!user || !staffRoles.includes(user.role)) {
    return (
      <main className="shell">
        <section className="empty-state">
          <span className="eyebrow">SetuCoach operations</span>
          <h1>Access restricted.</h1>
          <p>This workspace is available to coaches, teaching assistants, and administrators.</p>
          <Link className="button" href="/dashboard">
            Return to dashboard
          </Link>
        </section>
      </main>
    );
  }

  const now = new Date();
  const [
    courseCount,
    cohortCount,
    pendingEnrollments,
    publishedAssignments,
    upcomingSessions,
    cohorts,
  ] = await Promise.all([
    prisma.course.count({ where: { status: { not: "ARCHIVED" } } }),
    prisma.cohort.count({
      where: { status: { not: "ARCHIVED" }, course: { status: { not: "ARCHIVED" } } },
    }),
    prisma.cohortEnrollment.count({
      where: {
        status: "PENDING",
        cohort: { status: { not: "ARCHIVED" }, course: { status: { not: "ARCHIVED" } } },
      },
    }),
    prisma.assignment.count({
      where: {
        status: "PUBLISHED",
        cohort: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
      },
    }),
    prisma.learningSession.count({
      where: {
        startsAt: { gte: now },
        status: "SCHEDULED",
        cohort: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
      },
    }),
    prisma.cohort.findMany({
      where: { status: { not: "ARCHIVED" }, course: { status: { not: "ARCHIVED" } } },
      orderBy: { startDate: "asc" },
      take: 8,
      include: { course: true, _count: { select: { enrollments: true, sessions: true } } },
    }),
  ]);

  return (
    <div className={`dashboard-shell ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <span className="eyebrow">Teaching workspace</span>
          <h1>Your academy at a glance.</h1>
          <p>Welcome, {user.name}. Here’s the academy at a glance.</p>
        </div>
        <div className={styles.quickActions}>
          <Link href="/settings" className="icon-link">
            Settings
          </Link>
          <Link href="/admin/assignments" className="icon-link">
            Manage assignments
          </Link>
          <Link href="/admin/cohorts" className="icon-link">
            Manage cohorts
          </Link>
          {(user.role === Role.SUPER_ADMIN || user.role === Role.COACH) && (
            <Link href="/admin/courses" className="icon-link">
              Manage courses
            </Link>
          )}
          {user.role !== Role.TA && (
            <Link href="/admin/assignments/new" className="button">
              Create assessment
            </Link>
          )}
        </div>
      </header>

      <section className="ops-stats">
        <div className="stat-card">
          <span>Courses</span>
          <strong>{courseCount}</strong>
        </div>
        <div className="stat-card">
          <span>Open cohorts</span>
          <strong>{cohortCount}</strong>
        </div>
        <div className="stat-card">
          <span>Pending enrollments</span>
          <strong>{pendingEnrollments}</strong>
        </div>
        <div className="stat-card">
          <span>Upcoming sessions</span>
          <strong>{upcomingSessions}</strong>
        </div>
      </section>

      <section className="dashboard-section">
        <div className="section-heading">
          <div>
            <span className="card-label">Workspace</span>
            <h2>Cohorts</h2>
          </div>
          <span className="muted">{publishedAssignments} published assignments</span>
        </div>
        <div className="assignment-list">
          {cohorts.length ? (
            cohorts.map((cohort) => (
              <Link className="assignment-row" href={`/admin/cohorts/${cohort.id}`} key={cohort.id}>
                <div>
                  <span className="tag">{cohort.status}</span>
                  <h3>{cohort.name}</h3>
                  <span className="muted">{cohort.course.title}</span>
                </div>
                <span className="muted">
                  {cohort._count.enrollments} learners · {cohort._count.sessions} sessions
                </span>
              </Link>
            ))
          ) : (
            <p>No cohorts created yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
