import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { formatPrice } from "@/lib/marketplace";
import { prisma } from "@/lib/prisma";
import styles from "../../../../marketplace/marketplace.module.css";

export const dynamic = "force-dynamic";

export default async function CoursePreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const { id } = await params;
  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      instructor: { select: { name: true } },
      sections: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" }, include: { resources: { where: { status: "READY" }, select: { id: true, name: true } } } } } },
    },
  });
  if (!course) notFound();
  const outcomes = Array.isArray(course.learningOutcomes) ? course.learningOutcomes : [];
  return <div className={styles.detailPage}><div className="preview-banner"><strong>Admin student preview</strong><span>This draft is not public.</span><Link href={`/admin/courses/${course.id}`}>Back to studio</Link></div><section className={styles.detailHero}><div><span className="eyebrow">{course.category ?? "Course"} · {course.level ?? "All levels"}</span><h1>{course.title}</h1><p className={styles.detailLead}>{course.description ?? "Course description not added yet."}</p><div className={styles.meta}><span>{course.durationMinutes ? `${Math.round(course.durationMinutes / 60)} hours` : "Self-paced"}</span><span>{course.sections.reduce((count, section) => count + section.lessons.length, 0)} lessons</span><span>{course.status}</span></div><p>Created by <strong>{course.instructor?.name ?? "SetuCoach faculty"}</strong></p></div><aside className={styles.buyCard}><div className={styles.preview}><span>▶</span><small>Student-facing preview</small></div><strong className={styles.price}>{course.priceCents === 0 ? "Free" : formatPrice(course.priceCents)}</strong><p className="muted">Purchase controls are disabled in preview.</p></aside></section><section className={styles.detailBody}><h2>What you’ll learn</h2>{outcomes.length ? <ul className={styles.outcomes}>{outcomes.map((item) => <li key={String(item)}>✓ {String(item)}</li>)}</ul> : <p>No learning outcomes added yet.</p>}<h2>Course content</h2><div className={styles.curriculum}>{course.sections.length ? course.sections.map((section) => <details key={section.id} open><summary>{section.title}<span>{section.lessons.length} lessons</span></summary><div>{section.lessons.map((lesson) => <p key={lesson.id}><span>{lesson.isPreview ? "▶" : "▹"} {lesson.title}</span><small>{Math.ceil(lesson.durationSec / 60)} min{lesson.resources.length ? ` · ${lesson.resources.length} resource${lesson.resources.length === 1 ? "" : "s"}` : ""}</small></p>)}</div></details>) : <p>No curriculum added yet.</p>}</div></section></div>;
}
