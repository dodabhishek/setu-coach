import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { DisputeForm } from "./dispute-form";

export const dynamic = "force-dynamic";
export default async function AttemptHistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: { title: true, cohortId: true, status: true },
  });
  if (!assignment || assignment.status !== "PUBLISHED") notFound();
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId: assignment.cohortId, userId: user.id } },
  });
  if (enrollment?.status !== "ACTIVE") notFound();
  const requested = Number((await searchParams).page ?? 1);
  const page = Number.isInteger(requested) && requested > 0 && requested <= 10000 ? requested : 1;
  const submissions = await prisma.submission.findMany({
    where: { assignmentId: id, userId: user.id },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 20,
    take: 21,
    include: {
      disputes: {
        where: { studentId: user.id },
        select: { id: true, reason: true, status: true, resolution: true },
      },
      feedback: {
        where: { publishedAt: { lte: new Date() } },
        orderBy: { publishedAt: "desc" },
        select: { id: true, body: true, publishedAt: true },
      },
    },
  });
  return (
    <main className="dashboard-shell">
      <Link href={`/assignments/${id}`}>← Assignment</Link>
      <section className="dashboard-section">
        <h1>{assignment.title}: your attempts</h1>
        {!submissions.length && <p>No attempts on this page yet.</p>}
        {submissions.slice(0, 20).map((submission) => (
          <article className="authoring-card" key={submission.id}>
            <h2>
              Attempt {submission.attemptNo} · {submission.mode}
            </h2>
            <p>
              {submission.status} · Score: {submission.score?.toString() ?? "Pending"}
            </p>
            <time>{submission.submittedAt.toISOString()}</time>
            {submission.code && (
              <details>
                <summary>Your code</summary>
                <pre>{submission.code}</pre>
              </details>
            )}
            {submission.code && (
              <p>
                <Link href={`/submissions/${submission.id}`}>View execution results</Link>
              </p>
            )}
            <h3>Coach feedback</h3>
            {submission.disputes.map((dispute) => (
              <div key={dispute.id}>
                <h3>Grade review: {dispute.status}</h3>
                <p style={{ whiteSpace: "pre-wrap" }}>{dispute.reason}</p>
                {dispute.resolution && (
                  <p style={{ whiteSpace: "pre-wrap" }}>Resolution: {dispute.resolution}</p>
                )}
              </div>
            ))}
            {!submission.disputes.length &&
              submission.mode === "FINAL" &&
              ["PASSED", "FAILED", "ERROR", "TIMEOUT"].includes(submission.status) && (
                <DisputeForm submissionId={submission.id} />
              )}
            {!submission.feedback.length && <p>No published feedback yet.</p>}
            {submission.feedback.map((feedback) => (
              <p key={feedback.id} style={{ whiteSpace: "pre-wrap" }}>
                {feedback.body}
              </p>
            ))}
          </article>
        ))}
        <nav aria-label="Attempt pages">
          {page > 1 && <Link href={`/assignments/${id}/history?page=${page - 1}`}>Previous</Link>}{" "}
          {submissions.length > 20 && (
            <Link href={`/assignments/${id}/history?page=${page + 1}`}>Next</Link>
          )}
        </nav>
      </section>
    </main>
  );
}
