"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export function AssetUpload({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  async function finalize(id: string) {
    const response = await fetch(`/api/v1/assets/${id}/finalize`, { method: "POST" });
    if (!response.ok)
      throw new Error("The file has not passed scanning yet. Retry verification later.");
    setPending(null);
    setMessage("File verified and published.");
    router.refresh();
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const fields = new FormData(event.currentTarget);
      const file = fields.get("file") as File;
      const response = await fetch(`/api/v1/sessions/${sessionId}/assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          mimeType: file.type,
          byteSize: file.size,
          durationSec: file.type === "video/mp4" ? Number(fields.get("duration")) : undefined,
        }),
      });
      if (!response.ok)
        throw new Error(
          "Could not prepare upload. Check file type, size, duration, and storage configuration.",
        );
      const body = (await response.json()) as {
        resourceId: string;
        upload: { url: string; fields: Record<string, string> };
      };
      const data = new FormData();
      for (const [key, value] of Object.entries(body.upload.fields)) data.append(key, value);
      data.append("file", file);
      const sent = await fetch(body.upload.url, { method: "POST", body: data });
      if (!sent.ok) throw new Error("Upload failed. Check your connection and try again.");
      setPending(body.resourceId);
      await finalize(body.resourceId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  async function retry() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      await finalize(pending);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>Upload resources or recording</summary>
      <form className="authoring-form" onSubmit={upload}>
        <label>
          File
          <input
            type="file"
            name="file"
            required
            accept="application/pdf,text/plain,image/png,image/jpeg,video/mp4"
          />
        </label>
        <p>
          PDF, text, PNG/JPEG: up to 20 MB. MP4 recordings: up to 2 GB. Uploaded files remain
          private until verified.
        </p>
        <label>
          Recording duration in seconds (MP4 only)
          <input type="number" name="duration" min={1} max={86400} />
        </label>
        <button className="button" disabled={busy || Boolean(pending)}>
          {busy ? "Uploading/verifying…" : "Upload and verify"}
        </button>
      </form>
      {pending && (
        <button disabled={busy} onClick={retry}>
          Retry file verification
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
