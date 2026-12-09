import Link from "next/link";
import { AssignmentWorkspace } from "./assignment-workspace";
import styles from "../assessments.module.css";

type AssignmentPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AssignmentRoute({ params }: AssignmentPageProps) {
  const { id } = await params;

  return (
    <div className={`dashboard-shell ${styles.page}`}>
      <Link className="icon-link" href="/assignments">
        ← All assessments
      </Link>
      <section className="dashboard-section assignment-page">
        <span className="eyebrow">Assessment workspace</span>
        <p>
          <Link href={`/assignments/${id}/history`}>Your attempts and feedback</Link>
        </p>
        <AssignmentWorkspace assignmentId={id} />
      </section>
    </div>
  );
}
