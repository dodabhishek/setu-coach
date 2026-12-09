import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { ExecutionResults } from "@/app/assignments/[id]/execution-results";
export const dynamic = "force-dynamic";
export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) redirect("/login");
  const { id } = await params;
  return (
    <main className="dashboard-shell">
      <Link href="/dashboard">← Dashboard</Link>
      <section className="dashboard-section">
        <ExecutionResults submissionId={id} />
      </section>
    </main>
  );
}
