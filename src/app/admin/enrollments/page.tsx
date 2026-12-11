import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import styles from "../catalog.module.css";
import EnrollmentControls from "./enrollment-controls";

export const dynamic = "force-dynamic";

export default async function EnrollmentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const [students, courses, enrollments, cohortEnrollments] = await Promise.all([
    prisma.user.findMany({ where: { role: "STUDENT", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
    prisma.course.findMany({ where: { status: "PUBLISHED" }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    prisma.marketplaceEnrollment.findMany({ include: { user: { select: { id: true, name: true, email: true } }, course: { select: { title: true } } }, orderBy: { enrolledAt: "desc" }, take: 100 }),
    prisma.cohortEnrollment.findMany({ include: { user: { select: { name: true, email: true } }, cohort: { include: { course: { select: { title: true } } } } }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return <div className={`dashboard-shell ${styles.page}`}><header className={styles.header}><Link href="/admin">← Super Admin dashboard</Link><span className="eyebrow">Enrollment management</span><h1>Enrollments</h1><p>Review marketplace and cohort access. Complimentary access never creates a payment record.</p></header><EnrollmentControls students={students} courses={courses} /><section className={styles.detailGrid}><div className={styles.detailPanel}><span className="card-label">Marketplace access</span><h2>{enrollments.length} recent enrollments</h2>{enrollments.length ? enrollments.map((enrollment) => <div className="student-row" key={enrollment.id}><div><strong>{enrollment.user.name}</strong><small>{enrollment.user.email} · {enrollment.course.title}</small></div><span>{enrollment.type} · {enrollment.status}</span></div>) : <p>No marketplace enrollments yet.</p>}</div><div className={styles.detailPanel}><span className="card-label">Cohort access</span><h2>{cohortEnrollments.length} recent enrollments</h2>{cohortEnrollments.length ? cohortEnrollments.map((enrollment) => <div className="student-row" key={enrollment.id}><div><strong>{enrollment.user.name}</strong><small>{enrollment.user.email} · {enrollment.cohort.course.title} / {enrollment.cohort.name}</small></div><span>{enrollment.status}</span></div>) : <p>No cohort enrollments yet.</p>}</div></section></div>;
}
