import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ verificationId: string }>;
}) {
  const { verificationId } = await params;
  const certificate = await prisma.certificate.findUnique({
    where: { verificationId },
    select: {
      status: true,
      issuedAt: true,
      user: { select: { name: true } },
      cohort: { select: { name: true, course: { select: { title: true } } } },
    },
  });
  return (
    <main className="shell">
      <section className="dashboard-section">
        <h1>Certificate verification</h1>
        {!certificate ? (
          <p>No certificate was found for this verification ID.</p>
        ) : (
          <>
            <p className={certificate.status === "ISSUED" ? "success-message" : "form-error"}>
              {certificate.status === "ISSUED"
                ? "Valid certificate"
                : "Revoked certificate — no longer valid"}
            </p>
            <h2>{certificate.cohort.course.title}</h2>
            <p>Awarded to {certificate.user.name}</p>
            <p>{certificate.cohort.name}</p>
            <p>Issued {certificate.issuedAt.toISOString().slice(0, 10)}</p>
            <p>Verification ID: {verificationId}</p>
          </>
        )}
        <Link href="/">SetuCoach</Link>
      </section>
    </main>
  );
}
