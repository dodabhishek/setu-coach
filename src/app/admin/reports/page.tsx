import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import styles from "../catalog.module.css";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  return <div className={`dashboard-shell ${styles.page}`}><header className={styles.header}><Link href="/admin">← Super Admin dashboard</Link><span className="eyebrow">Platform administration</span><h1>Reports</h1><p>Export authorized operational records for finance, learner operations, and reconciliation.</p></header><section className={styles.grid}><article className={styles.card}><h2>Student report</h2><p>Accounts, status, enrollments, orders, and certificates.</p><a className="button" href="/api/v1/admin/reports/students">Download CSV</a></article><article className={styles.card}><h2>Enrollment report</h2><p>Marketplace access records and completion dates.</p><a className="button" href="/api/v1/admin/reports/enrollments">Download CSV</a></article><article className={styles.card}><h2>Orders report</h2><p>Payment state, totals, provider identifiers, and items.</p><a className="button" href="/api/v1/admin/reports/orders">Download CSV</a></article></section></div>;
}
