import Link from "next/link";
import { QuizForm } from "./quiz-form";

type AssignmentPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AssignmentPage({ params }: AssignmentPageProps) {
  const { id } = await params;

  return (
    <main className="dashboard-shell">
      <Link className="icon-link" href="/dashboard">
        ← Back to dashboard
      </Link>
      <section className="dashboard-section assignment-page">
        <span className="eyebrow">Assessment workspace</span>
        <QuizForm assignmentId={id} />
      </section>
    </main>
  );
}
