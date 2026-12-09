import Link from "next/link";
import { CodingPage } from "./coding-page";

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
        <CodingPage assignmentId={id} />
      </section>
    </main>
  );
}
