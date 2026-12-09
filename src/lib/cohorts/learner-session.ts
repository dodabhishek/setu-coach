export const publishedSessionCohort = {
  status: "PUBLISHED" as const,
  course: { status: "PUBLISHED" as const },
};

export function applyWatchDelta(
  current: { watchedSecs: number; updatedAt: Date } | null,
  delta: number,
  duration: number,
  now = new Date(),
) {
  const elapsed = current
    ? Math.max(0, Math.floor((now.getTime() - current.updatedAt.getTime()) / 1000))
    : 10;
  const accepted = Math.min(delta, Math.min(15, elapsed));
  const watchedSecs = Math.min(duration, (current?.watchedSecs ?? 0) + accepted);
  return {
    watchedSecs,
    durationSec: duration,
    completed: watchedSecs >= Math.ceil(duration * 0.9),
    accepted,
  };
}
