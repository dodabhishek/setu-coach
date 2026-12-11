import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import StudentManagement from "./student-management";
import styles from "./student-management.module.css";

export const dynamic = "force-dynamic";

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; courseId?: string; cohortId?: string; joinedFrom?: string; joinedTo?: string; sort?: string; page?: string; pageSize?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const status = params.status === "INACTIVE" ? false : params.status === "ACTIVE" ? true : undefined;
  const courseId = params.courseId?.trim() || undefined;
  const cohortId = params.cohortId?.trim() || undefined;
  const joinedFrom = params.joinedFrom?.trim() || undefined;
  const joinedTo = params.joinedTo?.trim() || undefined;
  const sort = params.sort === "name" ? "name" : params.sort === "oldest" ? "oldest" : "newest";
  const pageSize = [10, 25, 50].includes(Number(params.pageSize)) ? Number(params.pageSize) : 10;
  const parsedPage = Number(params.page);
  const requestedPage = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const where = { role: "STUDENT" as const, ...(status === undefined ? {} : { isActive: status }), ...(query ? { OR: [{ name: { contains: query, mode: "insensitive" as const } }, { email: { contains: query, mode: "insensitive" as const } }] } : {}), ...(courseId ? { marketplaceEnrollments: { some: { courseId } } } : {}), ...(cohortId ? { enrollments: { some: { cohortId } } } : {}), ...((joinedFrom || joinedTo) ? { createdAt: { ...(joinedFrom ? { gte: new Date(`${joinedFrom}T00:00:00.000Z`) } : {}), ...(joinedTo ? { lte: new Date(`${joinedTo}T23:59:59.999Z`) } : {}) } } : {}) };
  const [total, students, totalStudents, activeStudents, inactiveStudents, enrolledIds, courses, cohorts] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
    where,
    orderBy: sort === "name" ? { name: "asc" } : { createdAt: sort === "oldest" ? "asc" : "desc" },
    skip: (requestedPage - 1) * pageSize,
    take: pageSize,
    select: { id: true, name: true, email: true, isActive: true, createdAt: true, marketplaceEnrollments: { select: { progress: { select: { completed: true } } } }, _count: { select: { marketplaceEnrollments: true, enrollments: true, orders: true, certificates: true } } },
  }),
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "STUDENT", isActive: true } }),
    prisma.user.count({ where: { role: "STUDENT", isActive: false } }),
    prisma.marketplaceEnrollment.findMany({ where: { status: { not: "WITHDRAWN" }, user: { role: "STUDENT" } }, distinct: ["userId"], select: { userId: true } }),
    prisma.course.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    prisma.cohort.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / pageSize)));
  const stats = { total: totalStudents, active: activeStudents, inactive: inactiveStudents, enrolled: enrolledIds.length };
  return <main className={styles.page}><header className={styles.header}><div><nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link href="/admin">Dashboard</Link><span>/</span><span>Students</span></nav><div className={styles.eyebrow}>Student management</div><h1>Students</h1><p>Manage learners, enrollments, progress, and academic activity.</p></div><div className={styles.headerActions}><StudentManagement mode="header" /><a className={styles.exportAction} href="/api/v1/admin/reports/students">Export</a></div></header><StudentManagement mode="workspace" students={students} stats={stats} courses={courses} cohorts={cohorts} filters={{ query, status: params.status ?? "ALL", courseId: courseId ?? "", cohortId: cohortId ?? "", joinedFrom: joinedFrom ?? "", joinedTo: joinedTo ?? "", sort, page, pageSize, total }} /></main>;
}
