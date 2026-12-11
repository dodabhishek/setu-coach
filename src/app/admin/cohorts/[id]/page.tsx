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
import { learnerDate } from "@/lib/dashboard/load";
import styles from "../../catalog.module.css";

export const dynamic = "force-dynamic";
export default async function CohortPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "SUPER_ADMIN")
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
    <div className={`dashboard-shell ${styles.page}`}>
      <header className={styles.header}>
        <Link href="/admin/cohorts">← Cohorts</Link>
        <span className="eyebrow">
          {cohort.course.title} · {cohort.status}
        </span>
        <h1>{cohort.name}</h1>
        <p>
          {learnerDate(cohort.startDate, user.timezone)} –{" "}
          {learnerDate(cohort.endDate, user.timezone)} ({user.timezone})
        </p>
      </header>
      <section className={styles.summary} aria-label="Cohort summary">
        <div>
          <span>Enrolled learners</span>
          <strong>{cohort._count.enrollments}</strong>
        </div>
        <div>
          <span>Places reserved</span>
          <strong>
            {
              cohort.enrollments.filter((item) => ["ACTIVE", "PENDING"].includes(item.status))
                .length
            }{" "}
            / {cohort.capacity ?? "∞"}
          </strong>
        </div>
        <div>
          <span>Awaiting approval</span>
          <strong>{cohort.enrollments.filter((item) => item.status === "PENDING").length}</strong>
        </div>
      </section>
      <section className={styles.detailPanel}>
        <h2>Cohort workspace</h2>
        {user.role === "SUPER_ADMIN" && (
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
          Active and pending learners reserve capacity. Waitlisted learners do not reserve a place.
        </p>
        <h2>Sessions</h2>
        {!cohort.sessions.length && <p>No sessions yet.</p>}
        {cohort.sessions.map((session) => (
          <article className="assignment-row" key={session.id}>
            <div>
              <h3>{session.title}</h3>
              <p>
                {learnerDate(session.startsAt, user.timezone)} · {session.status}
              </p>
              {user.role === "SUPER_ADMIN" && cohort.status !== "ARCHIVED" && (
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
        {user.role === "SUPER_ADMIN" && cohort.status !== "ARCHIVED" && (
          <details className={styles.create}>
            <summary>Add a session</summary>
            <SessionForm cohortId={id} />
          </details>
        )}
        <EnrollmentRoster
          cohortId={id}
          enrollments={cohort.enrollments}
          canManage={user.role === "SUPER_ADMIN" && cohort.status !== "ARCHIVED"}
        />
        {user.role === "SUPER_ADMIN" && cohort.status !== "ARCHIVED" && (
          <details className={styles.create}>
            <summary>Invite a learner</summary>
            <InviteForm cohortId={id} />
          </details>
        )}
      </section>
    </div>
  );
}
