import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { DetailDialog } from "@/app/detail-dialog";
import { learnerDate } from "@/lib/learner-date";

export const dynamic = "force-dynamic";
export default async function CertificatesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const certificates = await prisma.certificate.findMany({
    where: { userId: user.id },
    orderBy: { issuedAt: "desc" },
    include: { cohort: { select: { name: true, course: { select: { title: true } } } } },
  });
  return (
    <main className="dashboard-shell formal-page certificates-page">
      <Link className="settings-back-link" href="/dashboard">
        ← Dashboard
      </Link>
      <header className="formal-page-header">
        <div>
          <span className="eyebrow">Achievements</span>
          <h1>Your certificates</h1>
          <p>View, verify, and download the certificates you have earned.</p>
        </div>
        <span className="formal-panel-count">{certificates.length}</span>
      </header>
      <section className="formal-panel">
        {!certificates.length && (
          <div className="formal-empty-state">
            <span className="settings-card-icon" aria-hidden="true">
              ✦
            </span>
            <div>
              <h2>No certificates yet</h2>
              <p>Your certificates will appear here after your coach issues them.</p>
            </div>
          </div>
        )}
        <div className="lms-card-grid">
          {certificates.map((certificate) => (
            <article key={certificate.id} className="lms-list-card">
              <DetailDialog
                title={certificate.cohort.course.title}
                trigger={
                  <>
                    <span className="lms-status">{certificate.status.toLowerCase()}</span>
                    <h2>{certificate.cohort.course.title}</h2>
                    <p>{certificate.cohort.name}</p>
                    <span className="detail-card-hint">View certificate details ↗</span>
                  </>
                }
              >
                <p>
                  {certificate.cohort.name} · {certificate.status}
                </p>
                <p>
                  Issued {learnerDate(certificate.issuedAt, user.timezone)} ({user.timezone})
                </p>
                <Link href={`/certificates/verify/${certificate.verificationId}`}>
                  Verify certificate
                </Link>
                {certificate.status === "ISSUED" && (
                  <p>
                    <a href={`/api/v1/certificates/${certificate.id}/download`}>
                      Download certificate (SVG)
                    </a>
                  </p>
                )}
                {certificate.status === "REVOKED" && (
                  <p className="notice">This certificate has been revoked.</p>
                )}
              </DetailDialog>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
