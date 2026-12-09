import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { learnerSessionStatuses } from "@/lib/cohorts/session-access";
import { publishedSessionCohort } from "@/lib/cohorts/learner-session";
import { learnerDate } from "@/lib/learner-date";

export const dynamic = "force-dynamic";
export default async function SchedulePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/admin/cohorts");
  const sessions = await prisma.learningSession.findMany({
    where: {
      status: { in: learnerSessionStatuses },
      cohort: {
        ...publishedSessionCohort,
        enrollments: { some: { userId: user.id, status: "ACTIVE" } },
      },
    },
    orderBy: { startsAt: "asc" },
    include: { cohort: { select: { name: true } } },
  });
  const now = new Date();
  const upcoming = sessions.filter((session) => session.endsAt >= now);
  const past = sessions.filter((session) => session.endsAt < now);
  return (
    <div className="dashboard-shell">
      <Link href="/dashboard">← Dashboard</Link>
      <section className="dashboard-section">
        <h1>Your classes</h1>
        <p>Times shown in {user.timezone}.</p>
        {[
          { label: "Upcoming classes", items: upcoming },
          { label: "Past classes", items: past },
        ].map(({ label, items }) => (
          <section key={label}>
            <h2>{label}</h2>
            {items.length ? (
              items.map((session) => (
                <Link key={session.id} href={`/sessions/${session.id}`} className="assignment-row">
                  <div>
                    <h3>{session.title}</h3>
                    <p>
                      {session.cohort.name} · {session.status}
                    </p>
                    <time dateTime={session.startsAt.toISOString()}>
                      {learnerDate(session.startsAt, user.timezone)}
                    </time>
                  </div>
                </Link>
              ))
            ) : (
              <p>No classes here yet.</p>
            )}
          </section>
        ))}
      </section>
    </div>
  );
}
