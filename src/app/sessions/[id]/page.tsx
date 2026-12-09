import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { canViewSession, safeMeetingUrl } from "@/lib/cohorts/session-access";

export const dynamic = "force-dynamic";
export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const session = await prisma.learningSession.findUnique({
    where: { id },
    include: {
      cohort: { select: { name: true } },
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
  if (!canViewSession(session.status, enrollment?.status)) notFound();
  const meetUrl = safeMeetingUrl(session.meetUrl);
  return (
    <main className="dashboard-shell">
      <Link href="/sessions">← All classes</Link>
      <section className="dashboard-section">
        <h1>{session.title}</h1>
        <p>
          {session.cohort.name} · {session.status}
        </p>
        <p>
          {session.startsAt.toISOString()} – {session.endsAt.toISOString()} (UTC)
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
              <video
                controls
                preload="metadata"
                style={{ width: "100%" }}
                src={`/api/v1/assets/${resource.id}/download`}
              />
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
    </main>
  );
}
