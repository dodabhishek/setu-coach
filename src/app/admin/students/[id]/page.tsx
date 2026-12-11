import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import styles from "../../catalog.module.css";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const { id } = await params;
  const student = await prisma.user.findFirst({ where: { id, role: "STUDENT" }, include: { marketplaceEnrollments: { include: { course: true }, orderBy: { enrolledAt: "desc" } }, enrollments: { include: { cohort: { include: { course: true } } }, orderBy: { createdAt: "desc" } }, orders: { orderBy: { createdAt: "desc" }, take: 20 }, certificates: { include: { cohort: { include: { course: true } } }, orderBy: { issuedAt: "desc" } }, _count: { select: { submissions: true, attendance: true, notifications: true } } } });
  if (!student) notFound();
  return <div className={`dashboard-shell ${styles.page}`}><header className={styles.header}><Link href={"/admin/students" as never}>← All students</Link><span className="eyebrow">Student profile</span><h1>{student.name}</h1><p>{student.email} · {student.isActive ? "Active account" : "Inactive account"}</p></header><section className="ops-stats"><div className="stat-card"><span>Purchased courses</span><strong>{student.marketplaceEnrollments.length}</strong></div><div className="stat-card"><span>Cohorts</span><strong>{student.enrollments.length}</strong></div><div className="stat-card"><span>Orders</span><strong>{student.orders.length}</strong></div><div className="stat-card"><span>Certificates</span><strong>{student.certificates.length}</strong></div></section><div className={styles.detailGrid}><section className={styles.detailPanel}><span className="card-label">Courses</span><h2>Learning activity</h2>{student.marketplaceEnrollments.length ? student.marketplaceEnrollments.map((enrollment) => <div className="student-row" key={enrollment.id}><div><strong>{enrollment.course.title}</strong><small>{enrollment.status} · enrolled {enrollment.enrolledAt.toLocaleDateString("en-IN")}</small></div><span>{enrollment.completedAt ? "Completed" : "In progress"}</span></div>) : <p>No marketplace enrollments.</p>}<h2>Cohorts</h2>{student.enrollments.length ? student.enrollments.map((enrollment) => <div className="student-row" key={enrollment.id}><div><strong>{enrollment.cohort.name}</strong><small>{enrollment.cohort.course.title}</small></div><span>{enrollment.status}</span></div>) : <p>No cohort enrollments.</p>}</section><section className={styles.detailPanel}><span className="card-label">Records</span><h2>Certificates</h2>{student.certificates.length ? student.certificates.map((certificate) => <div className="student-row" key={certificate.id}><div><strong>{certificate.cohort.course.title}</strong><small>{certificate.verificationId}</small></div><span>{certificate.status}</span></div>) : <p>No certificates issued.</p>}<h2>Activity counts</h2><p>{student._count.submissions} assessment submissions · {student._count.attendance} attendance records · {student._count.notifications} notifications</p></section></div></div>;
}
