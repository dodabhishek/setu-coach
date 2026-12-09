import Link from "next/link";
import { AssignmentWorkspace } from "./assignment-workspace";

type AssignmentPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AssignmentRoute({ params }: AssignmentPageProps) {
  const { id } = await params;

  return (
    <main className="dashboard-shell">
      <Link className="icon-link" href="/dashboard">
        ← Back to dashboard
      </Link>
      <section className="dashboard-section assignment-page">
        <span className="eyebrow">Assessment workspace</span>
        <p>
          <Link href={`/assignments/${id}/history`}>Your attempts and feedback</Link>
        </p>
        <AssignmentWorkspace assignmentId={id} />
      </section>
    </main>
  );
}
