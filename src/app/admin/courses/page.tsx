import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { CourseManager } from "./course-manager";
import styles from "../catalog.module.css";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const user = await getCurrentUser();
  if (!user || !["SUPER_ADMIN", "COACH"].includes(user.role)) {
    return (
      <main className="shell">
        <h1>Access restricted.</h1>
        <Link href="/admin">Return to operations</Link>
      </main>
    );
  }
  const courses = await prisma.course.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      status: true,
      _count: { select: { cohorts: true } },
    },
  });
  return (
    <div className={`dashboard-shell ${styles.page}`}>
      <header className={styles.header}>
        <Link href="/admin">← Teaching dashboard</Link>
        <span className="eyebrow">Learning management</span>
        <h1>Course catalog</h1>
        <p>Create learning content, organize cohorts, and prepare courses for publication.</p>
      </header>
      <section aria-label="Course management">
        <CourseManager courses={courses} canPublish={user.role === "SUPER_ADMIN"} />
      </section>
    </div>
  );
}
