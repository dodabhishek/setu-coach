import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { CourseManager } from "./course-manager";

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
    <main className="dashboard-shell">
      <Link href="/admin">← Back to operations</Link>
      <section className="dashboard-section authoring-page">
        <h1>Courses</h1>
        <CourseManager courses={courses} canPublish={user.role === "SUPER_ADMIN"} />
      </section>
    </main>
  );
}
