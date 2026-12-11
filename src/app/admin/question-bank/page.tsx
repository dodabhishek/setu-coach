import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import styles from "../catalog.module.css";
import QuestionBankForm from "./question-bank-form";
import QuestionActions from "./question-actions";
import QuestionBankTools from "./question-bank-tools";

export const dynamic = "force-dynamic";

export default async function QuestionBankPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const questions = await prisma.questionBankQuestion.findMany({ where: { isArchived: false }, orderBy: { updatedAt: "desc" }, take: 200, select: { id: true, prompt: true, type: true, subject: true, topic: true, difficulty: true, marks: true, version: true, updatedAt: true } });
  return <div className={`dashboard-shell ${styles.page}`}><header className={styles.header}><Link href="/admin">← Super Admin dashboard</Link><span className="eyebrow">Learning management</span><h1>Question bank</h1><p>Create reusable questions and keep published assessment content stable through versioned records.</p></header><QuestionBankTools /><QuestionBankForm /><section className="student-table-wrap"><table className="student-table"><thead><tr><th>Question</th><th>Type</th><th>Subject / topic</th><th>Difficulty</th><th>Marks</th><th>Version</th><th /></tr></thead><tbody>{questions.map((question) => <tr key={question.id}><td><strong>{question.prompt}</strong></td><td>{question.type}</td><td>{question.subject ?? "—"}<small>{question.topic ?? ""}</small></td><td>{question.difficulty}</td><td>{question.marks}</td><td>v{question.version}</td><td><QuestionActions id={question.id} /></td></tr>)}</tbody></table>{!questions.length && <div className={styles.empty}><h3>No questions yet</h3><p>Create the first reusable question above.</p></div>}</section></div>;
}
