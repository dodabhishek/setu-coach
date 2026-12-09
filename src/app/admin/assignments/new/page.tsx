import Link from "next/link";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { AuthoringForm } from "./authoring-form";

export const dynamic = "force-dynamic";

export default async function NewAssignmentPage() {
  const user = await getCurrentUser();
  const canAuthor = user?.role === Role.SUPER_ADMIN || user?.role === Role.COACH;
  if (!user || !canAuthor) {
    return (
      <main className="shell">
        <section className="empty-state">
          <span className="eyebrow">SetuCoach operations</span>
          <h1>Access restricted.</h1>
          <p>Only coaches and administrators can create assignments.</p>
          <Link className="button" href="/admin">
            Return to operations
          </Link>
        </section>
      </main>
    );
  }

  const cohorts = await prisma.cohort.findMany({
    where: { status: { not: "ARCHIVED" } },
    orderBy: { startDate: "asc" },
    select: { id: true, name: true, course: { select: { title: true } } },
  });

  return (
    <main className="dashboard-shell">
      <Link className="icon-link" href="/admin">
        ← Back to operations
      </Link>
      <section className="dashboard-section authoring-page">
        <span className="eyebrow">Assignment authoring</span>
        <h1>Create an assignment.</h1>
        <p>Draft a quiz or coding problem for an active cohort.</p>
        <AuthoringForm cohorts={cohorts} />
      </section>
    </main>
  );
}
