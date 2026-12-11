import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { getCourseReadiness } from "@/lib/courses/readiness";
import CourseStudio from "./course-studio";
import styles from "../../catalog.module.css";

export const dynamic = "force-dynamic";

export default async function CourseStudioPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const { id } = await params;
  const course = await prisma.course.findUnique({
    where: { id },
    include: { sections: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" }, include: { resources: { orderBy: { createdAt: "desc" } } } } } } },
  });
  if (!course) notFound();
  const readiness = await getCourseReadiness(id);
  return (
    <div className={`dashboard-shell ${styles.page}`}>
      <header className={styles.header}>
        <Link href="/admin/courses">← All courses</Link>
        <span className="eyebrow">Course creation studio</span>
        <h1>{course.title}</h1>
        <p>Plan the course, build its curriculum, and validate readiness before publishing.</p>
      </header>
      <CourseStudio course={course} readiness={readiness!} />
    </div>
  );
}
