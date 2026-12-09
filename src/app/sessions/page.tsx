import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { learnerSessionStatuses } from "@/lib/cohorts/session-access";

export const dynamic = "force-dynamic";
export default async function SchedulePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const sessions = await prisma.learningSession.findMany({
    where: {
      status: { in: learnerSessionStatuses },
      cohort: { enrollments: { some: { userId: user.id, status: "ACTIVE" } } },
    },
    orderBy: { startsAt: "asc" },
    include: { cohort: { select: { name: true } } },
  });
  const now = new Date();
  const upcoming = sessions.filter((session) => session.endsAt >= now);
  const past = sessions.filter((session) => session.endsAt < now);
  return (
    <main className="dashboard-shell">
      <Link href="/dashboard">← Dashboard</Link>
      <section className="dashboard-section">
        <h1>Your classes</h1>
        <p>Times are shown in UTC.</p>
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
                      {session.startsAt.toISOString().replace("T", " ").slice(0, 16)} UTC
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
    </main>
  );
}
