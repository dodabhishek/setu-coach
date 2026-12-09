import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { SessionForm } from "./session-form";
import { EnrollmentRoster } from "./enrollment-roster";
import { SessionActions } from "./session-actions";
import { CatalogEditor } from "../../catalog-editor";
import { InviteForm } from "./invite-form";
import { AssetUpload } from "./asset-upload";

export const dynamic = "force-dynamic";
export default async function CohortPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !["SUPER_ADMIN", "COACH", "TA"].includes(user.role))
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
      </main>
    );
  const { id } = await params;
  const cohort = await prisma.cohort.findUnique({
    where: { id },
    include: {
      course: true,
      sessions: {
        orderBy: { startsAt: "asc" },
        include: { resources: { select: { id: true, name: true, status: true } } },
      },
      _count: { select: { enrollments: true } },
      enrollments: {
        orderBy: { createdAt: "desc" },
        select: { id: true, status: true, user: { select: { name: true, email: true } } },
      },
    },
  });
  if (!cohort) notFound();
  return (
    <main className="dashboard-shell">
      <Link href="/admin/cohorts">← Cohorts</Link>
      <section className="dashboard-section">
        <h1>{cohort.name}</h1>
        {user.role !== "TA" && (
          <CatalogEditor
            kind="cohorts"
            id={id}
            status={cohort.status}
            admin={user.role === "SUPER_ADMIN"}
            fields={[
              { name: "name", label: "Name", value: cohort.name, required: true, maxLength: 160 },
              {
                name: "startDate",
                label: "Start (UTC)",
                value: cohort.startDate.toISOString().slice(0, 16),
                type: "datetime-local",
                required: true,
              },
              {
                name: "endDate",
                label: "End (UTC)",
                value: cohort.endDate.toISOString().slice(0, 16),
                type: "datetime-local",
                required: true,
              },
              {
                name: "capacity",
                label: "Capacity (blank for unlimited)",
                value: cohort.capacity?.toString() ?? "",
                type: "number",
              },
            ]}
          />
        )}
        <Link href={`/admin/cohorts/${id}/progress`}>Review learner progress</Link>
        <p>
          {cohort.course.title} · {cohort.status}
        </p>
        <p>
          {cohort._count.enrollments} enrollments · Capacity: {cohort.capacity ?? "Unlimited"}
        </p>
        <h2>Sessions</h2>
        {!cohort.sessions.length && <p>No sessions yet.</p>}
        {cohort.sessions.map((session) => (
          <article className="assignment-row" key={session.id}>
            <div>
              <h3>{session.title}</h3>
              <p>
                {session.startsAt.toISOString()} · {session.status}
              </p>
              {user.role !== "TA" && cohort.status !== "ARCHIVED" && (
                <>
                  <SessionActions cohortId={id} id={session.id} status={session.status} />
                  <AssetUpload sessionId={session.id} />
                  {session.resources.map((resource) => (
                    <p key={resource.id}>
                      {resource.name} · {resource.status}
                      {resource.status === "READY" && (
                        <>
                          {" "}
                          · <a href={`/api/v1/assets/${resource.id}/download`}>Download</a>
                        </>
                      )}
                    </p>
                  ))}
                  {["DRAFT", "SCHEDULED"].includes(session.status) && (
                    <details>
                      <summary>Edit session</summary>
                      <SessionForm
                        cohortId={id}
                        session={{
                          id: session.id,
                          title: session.title,
                          startsAt: session.startsAt.toISOString(),
                          endsAt: session.endsAt.toISOString(),
                          meetUrl: session.meetUrl,
                          summaryMd: session.summaryMd,
                        }}
                      />
                    </details>
                  )}
                </>
              )}
            </div>
          </article>
        ))}
        {user.role !== "TA" && cohort.status !== "ARCHIVED" && <SessionForm cohortId={id} />}
        <EnrollmentRoster
          cohortId={id}
          enrollments={cohort.enrollments}
          canManage={user.role !== "TA" && cohort.status !== "ARCHIVED"}
        />
        {user.role !== "TA" && cohort.status !== "ARCHIVED" && <InviteForm cohortId={id} />}
      </section>
    </main>
  );
}
