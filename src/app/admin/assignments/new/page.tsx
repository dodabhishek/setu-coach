import Link from "next/link";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { AuthoringForm } from "./authoring-form";

export const dynamic = "force-dynamic";

export default async function NewAssignmentPage() {
  const user = await getCurrentUser();
  const canAuthor = user?.role === Role.SUPER_ADMIN;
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
  let bankQuestions: { id: string; prompt: string; options: string[]; answer: string; explanation: string }[] = [];
  try {
    const records = await prisma.questionBankQuestion.findMany({ where: { isArchived: false, type: "SINGLE_CHOICE" }, orderBy: { updatedAt: "desc" }, take: 200, select: { id: true, prompt: true, options: true, answer: true, explanation: true } });
    bankQuestions = records.map((question) => ({ id: question.id, prompt: question.prompt, options: Array.isArray(question.options) ? question.options.map(String) : [], answer: String(question.answer), explanation: question.explanation ?? "" }));
  } catch {
    // The authoring flow remains available while the optional question-bank migration is pending.
  }

  return (
    <main className="dashboard-shell">
      <Link className="icon-link" href="/admin">
        ← Back to operations
      </Link>
      <section className="dashboard-section authoring-page">
        <span className="eyebrow">Assignment authoring</span>
        <h1>Create an assignment.</h1>
        <p>Draft a quiz or coding problem for an active cohort.</p>
        <AuthoringForm cohorts={cohorts} bankQuestions={bankQuestions} />
      </section>
    </main>
  );
}
