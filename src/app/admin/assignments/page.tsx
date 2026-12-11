import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { PublishAssignment } from "./publish-assignment";
import { DetailDialog } from "@/app/detail-dialog";

export const dynamic = "force-dynamic";
export default async function AssignmentsPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "SUPER_ADMIN")
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
      </main>
    );
  const assignments = await prisma.assignment.findMany({
    orderBy: { createdAt: "desc" },
    include: { cohort: { select: { name: true } }, _count: { select: { submissions: true } } },
  });
  return (
    <div className="dashboard-shell">
      <Link href="/admin">← Operations</Link>
      <section className="dashboard-section">
        <h1>Assignments</h1>
        {user.role === "SUPER_ADMIN" && (
          <Link className="button" href="/admin/assignments/new">
            Create assignment
          </Link>
        )}
        {!assignments.length && <p>No assignments yet.</p>}
        <div className="lms-card-grid">
          {assignments.map((assignment) => (
            <article className="lms-list-card" key={assignment.id}>
              <DetailDialog
                title={assignment.title}
                trigger={
                  <>
                    <span className="lms-status">
                      {assignment.status.toLowerCase().replaceAll("_", " ")}
                    </span>
                    <h2>{assignment.title}</h2>
                    <p>
                      {assignment.cohort.name} · {assignment.type}
                    </p>
                    <span className="detail-card-hint">View assessment details ↗</span>
                  </>
                }
              >
                <p>
                  {assignment.cohort.name} · {assignment.type} · {assignment.status}
                </p>
                <p>{assignment._count.submissions} submissions</p>
                {user.role === "SUPER_ADMIN" &&
                  ["DRAFT", "IN_REVIEW"].includes(assignment.status) && (
                    <Link href={`/admin/assignments/${assignment.id}/edit`}>Edit draft</Link>
                  )}
                <p>
                  <Link className="button" href={`/admin/assignments/${assignment.id}`}>
                    Review {assignment._count.submissions} submissions
                  </Link>
                </p>
                {user.role === "SUPER_ADMIN" &&
                  ["DRAFT", "IN_REVIEW"].includes(assignment.status) && (
                    <PublishAssignment id={assignment.id} title={assignment.title} />
                  )}
              </DetailDialog>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
