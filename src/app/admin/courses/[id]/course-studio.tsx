"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "../../catalog.module.css";
import LessonAssetUpload from "./lesson-asset-upload";

type Lesson = { id: string; title: string; description: string | null; durationSec: number; isPreview: boolean; resources: { id: string; name: string; status: string }[] };
type Section = { id: string; title: string; lessons: Lesson[] };
type Readiness = { title: boolean; description: boolean; category: boolean; level: boolean; learningOutcomes: boolean; sections: boolean; lessons: boolean; ready: boolean };
type Course = { id: string; title: string; slug: string; description: string | null; category: string | null; level: string | null; priceCents: number; originalPriceCents: number | null; durationMinutes: number; targetAudience: string | null; prerequisites: string | null; learningOutcomes: unknown; thumbnailUrl: string | null; featured: boolean; bestseller: boolean; sections: Section[] };

export default function CourseStudio({ course, readiness }: { course: Course; readiness: Readiness }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(course.sections[0]?.id ?? null);
  const outcomes = Array.isArray(course.learningOutcomes) ? course.learningOutcomes.join("\n") : "";

  async function request(url: string, method: string, body: object) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not save changes.");
      setMessage("Saved."); router.refresh(); return true;
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save changes."); return false; }
    finally { setBusy(false); }
  }
  async function publish() {
    const response = await fetch(`/api/v1/courses/${course.id}/publish`, { method: "POST" });
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) { setError(payload.error === "course_not_ready" ? "Complete every readiness item before publishing." : "Could not publish this course."); return; }
    setMessage("Course published."); router.refresh();
  }
  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    await request(`/api/v1/courses/${course.id}`, "PATCH", {
      ...data, priceCents: Number(data.priceCents || 0), originalPriceCents: data.originalPriceCents ? Number(data.originalPriceCents) : null,
      durationMinutes: Number(data.durationMinutes || 0), learningOutcomes: String(data.learningOutcomes || "").split("\n").map((item) => item.trim()).filter(Boolean), thumbnailUrl: data.thumbnailUrl || null, featured: data.featured === "on", bestseller: data.bestseller === "on",
    });
  }
  async function addSection(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const title = String(new FormData(event.currentTarget).get("title") || ""); if (await request(`/api/v1/courses/${course.id}/sections`, "POST", { title })) event.currentTarget.reset(); }
  async function addLesson(event: FormEvent<HTMLFormElement>, sectionId: string) { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); if (await request(`/api/v1/courses/${course.id}/sections/${sectionId}/lessons`, "POST", { title: data.title, description: data.description, durationSec: Number(data.durationSec || 0), isPreview: data.isPreview === "on" })) event.currentTarget.reset(); }
  async function editSection(event: FormEvent<HTMLFormElement>, sectionId: string) { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); await request(`/api/v1/courses/${course.id}/sections/${sectionId}`, "PATCH", { title: data.title }); }
  async function editLesson(event: FormEvent<HTMLFormElement>, sectionId: string, lessonId: string) { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); await request(`/api/v1/courses/${course.id}/sections/${sectionId}/lessons/${lessonId}`, "PATCH", { title: data.title, description: data.description || null, durationSec: Number(data.durationSec || 0), isPreview: data.isPreview === "on" }); }
  async function moveSection(index: number, direction: -1 | 1) { const other = course.sections[index + direction]; const current = course.sections[index]; if (!other) return; setBusy(true); setError(""); try { const first = await fetch(`/api/v1/courses/${course.id}/sections/${current.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sortOrder: index + direction }) }); const second = await fetch(`/api/v1/courses/${course.id}/sections/${other.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sortOrder: index }) }); if (!first.ok || !second.ok) throw new Error("Could not reorder sections."); setMessage("Curriculum order saved."); router.refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not reorder sections."); } finally { setBusy(false); } }
  async function moveLesson(section: Section, index: number, direction: -1 | 1) { const other = section.lessons[index + direction]; const current = section.lessons[index]; if (!other) return; setBusy(true); setError(""); try { const base = `/api/v1/courses/${course.id}/sections/${section.id}/lessons/`; const first = await fetch(`${base}${current.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sortOrder: index + direction }) }); const second = await fetch(`${base}${other.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sortOrder: index }) }); if (!first.ok || !second.ok) throw new Error("Could not reorder lessons."); setMessage("Curriculum order saved."); router.refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not reorder lessons."); } finally { setBusy(false); } }

  return <>
    <div className={styles.detailGrid}>
      <section className={styles.detailPanel}>
        <span className="card-label">Step 1</span><h2>Course planning</h2>
        <form className="authoring-form" onSubmit={saveDetails}>
          <label>Title<input name="title" defaultValue={course.title} required maxLength={160} /></label>
          <label>Slug<input name="slug" defaultValue={course.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
          <label>Thumbnail URL<input name="thumbnailUrl" type="url" defaultValue={course.thumbnailUrl ?? ""} placeholder="https://…" /></label>
          <label>Description<textarea name="description" defaultValue={course.description ?? ""} maxLength={5000} /></label>
          <div className="form-grid"><label>Category<input name="category" defaultValue={course.category ?? ""} /></label><label>Level<input name="level" defaultValue={course.level ?? ""} placeholder="Beginner" /></label></div>
          <div className="form-grid"><label>Price (paise)<input name="priceCents" type="number" min="0" defaultValue={course.priceCents} /></label><label>Original price (paise)<input name="originalPriceCents" type="number" min="0" defaultValue={course.originalPriceCents ?? ""} /></label></div>
          <label>Duration (minutes)<input name="durationMinutes" type="number" min="0" defaultValue={course.durationMinutes} /></label>
          <label>Target audience<textarea name="targetAudience" defaultValue={course.targetAudience ?? ""} /></label>
          <label>Prerequisites<textarea name="prerequisites" defaultValue={course.prerequisites ?? ""} /></label>
          <label>Learning outcomes <span className="muted">one per line</span><textarea name="learningOutcomes" defaultValue={outcomes} /></label>
          <label className="checkbox"><input name="featured" type="checkbox" defaultChecked={course.featured} /> Feature this course in the marketplace</label>
          <label className="checkbox"><input name="bestseller" type="checkbox" defaultChecked={course.bestseller} /> Mark as bestseller</label>
          <button className="button" disabled={busy}>Save planning details</button>
        </form>
      </section>
      <section className={styles.detailPanel}>
        <span className="card-label">Readiness</span><h2>Before publishing</h2>
        <ul className="readiness-list"><li className={readiness.title ? "complete" : ""}>Course title</li><li className={readiness.description ? "complete" : ""}>Description</li><li className={readiness.category ? "complete" : ""}>Category</li><li className={readiness.level ? "complete" : ""}>Difficulty level</li><li className={readiness.learningOutcomes ? "complete" : ""}>Learning outcomes</li><li className={readiness.sections ? "complete" : ""}>At least one section</li><li className={readiness.lessons ? "complete" : ""}>At least one lesson</li></ul>
        <div className="dashboard-actions"><Link className="button" href={`/admin/courses/${course.id}/preview` as never}>Preview as student</Link><button className="button" type="button" disabled={busy || !readiness.ready} onClick={publish}>Publish course</button></div>
        <p className="muted">Publishing is validated again on the server before changing the course lifecycle.</p>
      </section>
    </div>
    {message && <p role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}
    <section className={styles.detailPanel}>
      <span className="card-label">Step 2</span><h2>Curriculum builder</h2><p>Course → sections → lessons. Add content in draft, then preview it in the marketplace.</p>
      <form className="inline-form" onSubmit={addSection}><input name="title" required placeholder="New section title" aria-label="New section title" /><button className="button" disabled={busy}>Add section</button></form>
      <div className="curriculum-editor">{course.sections.map((section, index) => <article className="curriculum-section" key={section.id}><button type="button" className="curriculum-heading" onClick={() => setOpen(open === section.id ? null : section.id)} aria-expanded={open === section.id}><span><strong>Section {index + 1}</strong><br />{section.title}</span><span>{section.lessons.length} lessons · {open === section.id ? "−" : "+"}</span></button>{open === section.id && <div className="curriculum-body"><form className="inline-form" onSubmit={(event) => editSection(event, section.id)}><input name="title" defaultValue={section.title} required aria-label={`Edit ${section.title}`} /><button className="button" disabled={busy}>Save section</button><button type="button" className="text-button" disabled={busy || index === 0} onClick={() => moveSection(index, -1)}>Move up</button><button type="button" className="text-button" disabled={busy || index === course.sections.length - 1} onClick={() => moveSection(index, 1)}>Move down</button></form><ol>{section.lessons.map((lesson, lessonIndex) => <li key={lesson.id}><form className="lesson-edit-form" onSubmit={(event) => editLesson(event, section.id, lesson.id)}><input name="title" defaultValue={lesson.title} required aria-label={`Edit ${lesson.title}`} /><textarea name="description" defaultValue={lesson.description ?? ""} placeholder="Lesson content or summary" aria-label={`Description for ${lesson.title}`} /><input name="durationSec" type="number" min="0" defaultValue={lesson.durationSec} aria-label="Lesson duration in seconds" /><label className="checkbox"><input name="isPreview" type="checkbox" defaultChecked={lesson.isPreview} /> Preview</label><button className="text-button" disabled={busy}>Save</button><button type="button" className="text-button" disabled={busy || lessonIndex === 0} onClick={() => moveLesson(section, lessonIndex, -1)}>↑</button><button type="button" className="text-button" disabled={busy || lessonIndex === section.lessons.length - 1} onClick={() => moveLesson(section, lessonIndex, 1)}>↓</button></form><LessonAssetUpload courseId={course.id} sectionId={section.id} lessonId={lesson.id} resources={lesson.resources} /></li>)}</ol><form className="inline-form" onSubmit={(event) => addLesson(event, section.id)}><input name="title" required placeholder="Lesson title" aria-label={`Add lesson to ${section.title}`} /><input name="durationSec" type="number" min="0" placeholder="Seconds" aria-label="Lesson duration in seconds" /><label className="checkbox"><input name="isPreview" type="checkbox" /> Free preview</label><button className="button" disabled={busy}>Add lesson</button></form></div>}</article>)}</div>
      {!course.sections.length && <div className={styles.empty}><h3>Start with your first section</h3><p>Sections keep the learning journey easy to scan and support flexible lesson ordering.</p></div>}
    </section>
  </>;
}
