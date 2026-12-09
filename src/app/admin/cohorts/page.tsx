import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { CohortForm } from "./cohort-form";

export const dynamic = "force-dynamic";
export default async function CohortsPage() {
  const user = await getCurrentUser();
  if (!user || !["SUPER_ADMIN", "COACH", "TA"].includes(user.role))
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
      </main>
    );
  const [courses, cohorts] = await Promise.all([
    prisma.course.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: { id: true, title: true },
      orderBy: { title: "asc" },
    }),
    prisma.cohort.findMany({ include: { course: true }, orderBy: { startDate: "desc" } }),
  ]);
  return (
    <main className="dashboard-shell">
      <Link href="/admin">← Operations</Link>
      <section className="dashboard-section">
        <h1>Cohorts</h1>
        {user.role !== "TA" && <CohortForm courses={courses} />}
        <h2>All cohorts</h2>
        <div className="assignment-list">
          {cohorts.map((cohort) => (
            <Link className="assignment-row" key={cohort.id} href={`/admin/cohorts/${cohort.id}`}>
              <div>
                <h3>{cohort.name}</h3>
                <p>
                  {cohort.course.title} · {cohort.status}
                </p>
              </div>
            </Link>
          ))}
        </div>
        {!cohorts.length && <p>No cohorts yet.</p>}
      </section>
    </main>
  );
}
