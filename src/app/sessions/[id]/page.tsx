import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { canViewSession, safeMeetingUrl } from "@/lib/cohorts/session-access";
import { publishedSessionCohort } from "@/lib/cohorts/learner-session";
import { learnerDate } from "@/lib/learner-date";
import { RecordingPlayer } from "./recording-player";

export const dynamic = "force-dynamic";
export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/admin/cohorts");
  const { id } = await params;
  const session = await prisma.learningSession.findUnique({
    where: { id },
    include: {
      cohort: { select: { name: true, status: true, course: { select: { status: true } } } },
      resources: {
        where: { status: "READY" },
        select: { id: true, name: true, mimeType: true, storageKey: true },
      },
    },
  });
  if (!session) notFound();
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId: session.cohortId, userId: user.id } },
  });
  if (
    !canViewSession(session.status, enrollment?.status) ||
    session.cohort.status !== "PUBLISHED" ||
    session.cohort.course.status !== "PUBLISHED"
  )
    notFound();
  const meetUrl = safeMeetingUrl(session.meetUrl);
  return (
    <div className="dashboard-shell">
      <Link href="/sessions">← All classes</Link>
      <section className="dashboard-section">
        <h1>{session.title}</h1>
        <p>
          {session.cohort.name} · {session.status}
        </p>
        <p>
          {learnerDate(session.startsAt, user.timezone)} –{" "}
          {learnerDate(session.endsAt, user.timezone)} ({user.timezone})
        </p>
        {meetUrl && ["SCHEDULED", "LIVE"].includes(session.status) && (
          <a className="button" href={meetUrl} rel="noopener noreferrer" target="_blank">
            Join class
          </a>
        )}
        {session.status === "CANCELLED" && <p className="notice">This class has been cancelled.</p>}
        <h2>Session notes</h2>
        {session.resources
          .filter(
            (resource) =>
              resource.mimeType === "video/mp4" && resource.storageKey === session.videoAssetId,
          )
          .map((resource) => (
            <section key={resource.id}>
              <h2>Class recording</h2>
              {session.status === "COMPLETED" && session.videoDurationSec ? (
                <RecordingPlayer
                  sessionId={session.id}
                  resourceId={resource.id}
                  durationSec={session.videoDurationSec}
                />
              ) : (
                <p>The recording will be ready after this class is complete.</p>
              )}
            </section>
          ))}
        <h2>Resources</h2>
        {!session.resources.length && <p>No resources published yet.</p>}
        {session.resources
          .filter((resource) => resource.mimeType !== "video/mp4")
          .map((resource) => (
            <p key={resource.id}>
              <a href={`/api/v1/assets/${resource.id}/download`}>{resource.name}</a>
            </p>
          ))}
        <p style={{ whiteSpace: "pre-wrap" }}>
          {session.summaryMd || "Notes will appear here when your coach adds them."}
        </p>
      </section>
    </div>
  );
}
