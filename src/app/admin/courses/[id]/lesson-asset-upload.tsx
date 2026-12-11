"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function LessonAssetUpload({ courseId, sectionId, lessonId, resources }: { courseId: string; sectionId: string; lessonId: string; resources: { id: string; name: string; status: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/v1/courses/${courseId}/sections/${sectionId}/lessons/${lessonId}/assets`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name, mimeType: file.type, byteSize: file.size, durationSec: file.type === "video/mp4" ? Number(form.get("duration")) : undefined }) });
      if (!response.ok) throw new Error("Could not prepare the upload. Check file type and size.");
      const body = (await response.json()) as { resourceId: string; upload: { url: string; fields: Record<string, string> } };
      const uploadForm = new FormData();
      Object.entries(body.upload.fields).forEach(([key, value]) => uploadForm.append(key, value));
      uploadForm.append("file", file);
      const sent = await fetch(body.upload.url, { method: "POST", body: uploadForm });
      if (!sent.ok) throw new Error("Upload failed.");
      const finalized = await fetch(`/api/v1/courses/${courseId}/sections/${sectionId}/lessons/${lessonId}/assets/${body.resourceId}/finalize`, { method: "POST" });
      if (!finalized.ok) throw new Error("The file did not pass verification.");
      event.currentTarget.reset(); router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Upload failed."); }
    finally { setBusy(false); }
  }
  return <div className="lesson-assets"><strong>Resources</strong>{resources.length ? <ul>{resources.map((resource) => <li key={resource.id}>{resource.name} · {resource.status}</li>)}</ul> : <p className="muted">No resources attached.</p>}<form className="inline-form" onSubmit={upload}><input type="file" name="file" required accept="application/pdf,text/plain,image/png,image/jpeg,video/mp4" /><input type="number" name="duration" min="1" max="86400" placeholder="Video seconds" aria-label="Video duration in seconds" /><button className="text-button" disabled={busy}>{busy ? "Uploading…" : "Upload resource"}</button></form>{error && <p className="form-error" role="alert">{error}</p>}</div>;
}
