import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { CohortForm } from "./cohort-form";
import { CohortList } from "./cohort-list";
import { learnerDate } from "@/lib/dashboard/load";
import styles from "../catalog.module.css";

export const dynamic = "force-dynamic";
export default async function CohortsPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user || !["SUPER_ADMIN", "COACH", "TA"].includes(user.role))
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
      </main>
    );
  const [courses, cohorts] = await Promise.all([
    prisma.course.findMany({
      select: { id: true, title: true, status: true },
      orderBy: { title: "asc" },
    }),
    prisma.cohort.findMany({
      include: {
        course: true,
        enrollments: { select: { status: true } },
        _count: { select: { sessions: true } },
      },
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
    }),
  ]);
  const { course } = await searchParams;
  const allCourses = Array.from(
    new Map(
      [
        ...courses,
        ...cohorts.map((cohort) => ({ id: cohort.courseId, title: cohort.course.title })),
      ].map((item) => [item.id, item]),
    ).values(),
  );
  const initialCourse =
    typeof course === "string" && allCourses.some((item) => item.id === course) ? course : "ALL";
  return (
    <div className={`dashboard-shell ${styles.page}`}>
      <header className={styles.header}>
        <Link href="/admin">← Teaching dashboard</Link>
        <span className="eyebrow">Learning management</span>
        <h1>Cohorts & learners</h1>
        <p>Organize batches, manage access, and keep live learning on track.</p>
      </header>
      <section className={styles.summary} aria-label="Cohort summary">
        <div>
          <span>Total cohorts</span>
          <strong>{cohorts.length}</strong>
        </div>
        <div>
          <span>Published</span>
          <strong>{cohorts.filter((item) => item.status === "PUBLISHED").length}</strong>
        </div>
        <div>
          <span>Pending enrollments</span>
          <strong>
            {cohorts.reduce(
              (sum, item) =>
                sum +
                item.enrollments.filter((enrollment) => enrollment.status === "PENDING").length,
              0,
            )}
          </strong>
        </div>
      </section>
      {user.role !== "TA" && (
        <details className={styles.create}>
          <summary>Create a cohort</summary>
          <CohortForm courses={courses.filter((item) => item.status !== "ARCHIVED")} />
        </details>
      )}
      {user.role === "TA" && (
        <p className="notice">
          You can review cohorts and learners. A coach or super admin manages changes.
        </p>
      )}
      <CohortList
        key={initialCourse}
        initialCourse={initialCourse}
        courses={allCourses}
        cohorts={cohorts.map((cohort) => ({
          id: cohort.id,
          courseId: cohort.courseId,
          courseTitle: cohort.course.title,
          name: cohort.name,
          status: cohort.status,
          capacity: cohort.capacity,
          occupied: cohort.enrollments.filter((item) => ["ACTIVE", "PENDING"].includes(item.status))
            .length,
          learners: cohort.enrollments.length,
          sessions: cohort._count.sessions,
          dates: `${learnerDate(cohort.startDate, user.timezone)} – ${learnerDate(cohort.endDate, user.timezone)} (${user.timezone})`,
        }))}
      />
    </div>
  );
}
