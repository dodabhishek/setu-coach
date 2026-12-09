import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { FeedbackForm } from "./feedback-form";
import { DisputeForm } from "@/app/assignments/[id]/history/dispute-form";

export const dynamic = "force-dynamic";
export default async function AssignmentReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user || !["SUPER_ADMIN", "COACH", "TA"].includes(user.role))
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
      </main>
    );
  const { id } = await params;
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      cohort: { select: { name: true } },
      submissions: {
        orderBy: { submittedAt: "desc" },
        include: {
          disputes: { orderBy: { createdAt: "desc" } },
          user: { select: { name: true } },
          feedback: { orderBy: { createdAt: "desc" }, select: { id: true, body: true } },
        },
      },
    },
  });
  if (!assignment) notFound();
  return (
    <main className="dashboard-shell">
      <Link href="/admin/assignments">← Assignments</Link>
      <section className="dashboard-section">
        <h1>{assignment.title}</h1>
        <p>
          {assignment.cohort.name} · {assignment.status}
        </p>
        <h2>Submissions</h2>
        {!assignment.submissions.length && <p>No submissions yet.</p>}
        {assignment.submissions.map((submission) => (
          <article className="authoring-card" key={submission.id}>
            <h3>
              {submission.user.name} · Attempt {submission.attemptNo}
            </h3>
            <p>
              {submission.mode} · {submission.status} · Score:{" "}
              {submission.score?.toString() ?? "Pending"}
            </p>
            <time>{submission.submittedAt.toISOString()}</time>
            {submission.code && <pre>{submission.code}</pre>}
            {submission.answers && <pre>{JSON.stringify(submission.answers, null, 2)}</pre>}
            {submission.feedback.map((feedback) => (
              <p key={feedback.id} style={{ whiteSpace: "pre-wrap" }}>
                {feedback.body}
              </p>
            ))}
            <FeedbackForm submissionId={submission.id} />
            {submission.disputes.map((dispute) => (
              <div key={dispute.id}>
                <h4>Grade review: {dispute.status}</h4>
                <p style={{ whiteSpace: "pre-wrap" }}>{dispute.reason}</p>
                {dispute.resolution && (
                  <p style={{ whiteSpace: "pre-wrap" }}>Resolution: {dispute.resolution}</p>
                )}
                {dispute.status === "OPEN" && user.role !== "TA" && (
                  <DisputeForm disputeId={dispute.id} />
                )}
              </div>
            ))}
          </article>
        ))}
      </section>
    </main>
  );
}
