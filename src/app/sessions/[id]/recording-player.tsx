"use client";

import { useEffect, useRef, useState } from "react";

type Progress = { watchedSecs: number; durationSec: number; completed: boolean };

export function RecordingPlayer({
  sessionId,
  resourceId,
  durationSec,
}: {
  sessionId: string;
  resourceId: string;
  durationSec: number;
}) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastPosition = useRef<number | null>(null);
  const pending = useRef(0);
  const sending = useRef(false);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    fetch(`/api/v1/sessions/${sessionId}/progress`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Progress is unavailable. Playback is still available.");
        return response.json() as Promise<Progress>;
      })
      .then((value) => {
        if (active.current) setProgress(value);
      })
      .catch((reason: unknown) => {
        if (active.current)
          setError(reason instanceof Error ? reason.message : "Progress is unavailable.");
      });
    return () => {
      active.current = false;
    };
  }, [sessionId]);

  async function saveProgress() {
    if (sending.current || pending.current < 5) return;
    sending.current = true;
    const delta = Math.min(15, Math.floor(pending.current));
    try {
      const response = await fetch(`/api/v1/sessions/${sessionId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ watchedDeltaSec: delta }),
      });
      if (!response.ok)
        throw new Error(
          response.status === 404
            ? "Recording access has changed. Refresh the page."
            : "Progress could not be saved. Keep the page open and retry playback.",
        );
      const value = (await response.json()) as Progress;
      pending.current = Math.max(0, pending.current - delta);
      if (active.current) {
        setProgress(value);
        setError(null);
      }
    } catch (reason) {
      if (active.current)
        setError(reason instanceof Error ? reason.message : "Progress could not be saved.");
    } finally {
      sending.current = false;
    }
  }

  function onTimeUpdate(video: HTMLVideoElement) {
    const previous = lastPosition.current;
    lastPosition.current = video.currentTime;
    if (previous === null || video.paused || video.seeking) return;
    const advance = video.currentTime - previous;
    if (advance > 0 && advance <= 2) pending.current += Math.min(advance, 1.25);
    if (pending.current >= 8) void saveProgress();
  }

  return (
    <div>
      <video
        controls
        preload="metadata"
        style={{ width: "100%" }}
        src={`/api/v1/assets/${resourceId}/download`}
        onTimeUpdate={(event) => onTimeUpdate(event.currentTarget)}
        onSeeking={() => {
          lastPosition.current = null;
        }}
        onPause={() => {
          lastPosition.current = null;
          void saveProgress();
        }}
        onEnded={() => {
          lastPosition.current = null;
          void saveProgress();
        }}
      />
      <p role="status">
        {progress
          ? `${Math.min(progress.watchedSecs, durationSec)} of ${durationSec} seconds reviewed${progress.completed ? " · Review complete" : ""}`
          : "Loading recording progress…"}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {error && (
        <button type="button" className="button" onClick={() => void saveProgress()}>
          Retry saving progress
        </button>
      )}
    </div>
  );
}
