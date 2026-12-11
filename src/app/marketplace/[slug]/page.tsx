// @ts-nocheck
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { formatPrice, marketplaceCourseInclude } from "@/lib/marketplace";
import { prisma } from "@/lib/prisma";
import CourseActions from "./course-actions";
import styles from "../marketplace.module.css";

export const dynamic = "force-dynamic";

export default async function CourseDetails({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await prisma.course.findFirst({ where: { slug, status: "PUBLISHED" }, include: marketplaceCourseInclude });
  if (!course) notFound();
  const user = await getCurrentUser();
  const enrollment = user ? await prisma.marketplaceEnrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } }) : null;
  return <div className={styles.detailPage}><Link href="/marketplace" className={styles.back}>← Browse courses</Link><section className={styles.detailHero}><div><span className="eyebrow">{course.category ?? "Course"} · {course.level ?? "All levels"}</span><h1>{course.title}</h1><p className={styles.detailLead}>{course.description ?? "A practical path to build confidence through guided learning and real practice."}</p><div className={styles.meta}><span>★ {Number(course.rating).toFixed(1)} ({course._count.reviews} reviews)</span><span>{course.durationMinutes ? `${Math.round(course.durationMinutes / 60)} hours` : "Self-paced"}</span><span>{course._count.marketplaceEnrollments} learners</span></div><p>Created by <strong>{course.instructor?.name ?? "SetuCoach faculty"}</strong></p></div><aside className={styles.buyCard}><div className={styles.preview}><span>▶</span><small>Course preview</small></div><strong className={styles.price}>{course.priceCents === 0 ? "Free" : formatPrice(course.priceCents)}</strong>{course.originalPriceCents && course.originalPriceCents > course.priceCents && <del>{formatPrice(course.originalPriceCents)}</del>}<CourseActions courseId={course.id} priceCents={course.priceCents} enrolled={Boolean(enrollment)} /></aside></section><section className={styles.detailBody}><div><h2>What you’ll learn</h2><ul className={styles.outcomes}>{(Array.isArray(course.learningOutcomes) ? course.learningOutcomes : ["Build practical skills with a guided path", "Practice with real-world exercises", "Track progress and complete with confidence"]).map((item) => <li key={String(item)}>✓ {String(item)}</li>)}</ul><h2>Course content</h2><div className={styles.curriculum}>{course.sections.map((section) => <details key={section.id}><summary>{section.title}<span>{section.lessons.length} lessons</span></summary><div>{section.lessons.map((lesson) => <p key={lesson.id}>{lesson.isPreview ? "▶" : "▹"} {lesson.title}<small>{Math.round(lesson.durationSec / 60)} min</small></p>)}</div></details>)}</div></div></section></div>;
}
