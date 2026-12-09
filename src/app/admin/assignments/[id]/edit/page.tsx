import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { AuthoringForm } from "../../new/authoring-form";

export const dynamic = "force-dynamic";
export default async function EditAssignmentPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor || !["SUPER_ADMIN", "COACH"].includes(actor.role))
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
      </main>
    );
  const { id } = await params;
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      cohort: { include: { course: { select: { title: true } } } },
      quiz: { include: { questions: { orderBy: { sortOrder: "asc" } } } },
      coding: { include: { testCases: { orderBy: { sortOrder: "asc" } } } },
      _count: { select: { submissions: true } },
    },
  });
  if (!assignment) notFound();
  const editable =
    ["DRAFT", "IN_REVIEW"].includes(assignment.status) &&
    !assignment._count.submissions &&
    assignment.cohort.status !== "ARCHIVED";
  return (
    <main className="dashboard-shell">
      <Link href="/admin/assignments">← Assignments</Link>
      <section className="dashboard-section authoring-page">
        <h1>Edit {assignment.title}</h1>
        {!editable ? (
          <p>
            This assignment is locked. Published assignments and assignments with submissions cannot
            be edited.
          </p>
        ) : (
          <AuthoringForm
            cohorts={[assignment.cohort]}
            initial={{
              id,
              title: assignment.title,
              type: assignment.type,
              cohortId: assignment.cohortId,
              maxAttempts: assignment.maxAttempts,
              dueAt: assignment.dueAt?.toISOString() ?? null,
              quiz: assignment.quiz
                ? {
                    timeLimitSec: assignment.quiz.timeLimitSec,
                    feedbackAt: assignment.quiz.feedbackAt?.toISOString() ?? null,
                    questions: assignment.quiz.questions.map((question) => ({
                      prompt: question.prompt,
                      options: question.options as string[],
                      correctIndex: question.correctIndex,
                      explanation: question.explanation ?? "",
                    })),
                  }
                : null,
              coding: assignment.coding
                ? {
                    statementMd: assignment.coding.statementMd,
                    starterCode: assignment.coding.starterCode,
                    testCases: assignment.coding.testCases,
                  }
                : null,
            }}
          />
        )}
      </section>
    </main>
  );
}
