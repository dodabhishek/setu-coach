// @ts-nocheck
import Link from "next/link";
import { getPublishedCourses, formatPrice } from "@/lib/marketplace";
import MarketplaceControls from "./marketplace-controls";
import styles from "./marketplace.module.css";

export const dynamic = "force-dynamic";

export default async function MarketplacePage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const params = await searchParams;
  const courses = await getPublishedCourses(params.q, params.category);
  const categories = [...new Set(courses.map((course) => course.category).filter(Boolean))] as string[];
  return <div className={styles.page}>
    <section className={styles.hero}><span className="eyebrow">The SetuCoach marketplace</span><h1>Build skills that move with you.</h1><p>Choose focused courses, learn at your pace, and keep every win in one calm learning home.</p><MarketplaceControls categories={categories} /></section>
    <div className={styles.toolbar}><div><span className="eyebrow">Curated learning</span><h2>{params.q ? `Results for “${params.q}”` : "Explore all courses"}</h2></div><span>{courses.length} courses</span></div>
    {courses.length ? <div className={styles.grid}>{courses.map((course) => <Link className={styles.card} href={`/marketplace/${course.slug}` as never} key={course.id}>
      <div className={styles.thumbnail} style={course.thumbnailUrl ? { backgroundImage: `url(${course.thumbnailUrl})` } : undefined}><span>{course.category ?? "SetuCoach course"}</span>{course.bestseller && <b>Bestseller</b>}</div>
      <div className={styles.cardBody}><h3>{course.title}</h3><p>{course.description ?? "A practical learning path designed for steady progress."}</p><small>{course.instructor?.name ?? "SetuCoach faculty"} · {course.durationMinutes ? `${Math.round(course.durationMinutes / 60)}h` : "Self-paced"}</small><div className={styles.cardFooter}><span className={styles.rating}>★ {Number(course.rating).toFixed(1)} <small>({course._count.reviews})</small></span><strong>{course.priceCents === 0 ? "Free" : formatPrice(course.priceCents)}</strong></div></div>
    </Link>)}</div> : <div className={styles.empty}><h3>No courses match that search.</h3><p>Try a broader search or browse the full catalogue.</p><Link className="button" href={"/marketplace" as never}>Clear filters</Link></div>}
  </div>;
}
