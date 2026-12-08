import { AttendanceStatus } from "@prisma/client";

export type AttendanceParticipant = {
  email?: string;
  joinedAt: Date;
  leftAt: Date;
};

export type AttendanceResult = {
  email: string;
  status: AttendanceStatus;
  participationPct: number;
};

function mergeDurationMs(intervals: Array<{ start: Date; end: Date }>): number {
  const sorted = intervals
    .filter((interval) => interval.end > interval.start)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  let total = 0;
  let current = sorted[0];

  for (let index = 1; current && index < sorted.length; index += 1) {
    const next = sorted[index];
    if (next.start <= current.end) {
      if (next.end > current.end) current = { start: current.start, end: next.end };
    } else {
      total += current.end.getTime() - current.start.getTime();
      current = next;
    }
  }

  if (current) total += current.end.getTime() - current.start.getTime();
  return total;
}

export function reconcileParticipants(
  participants: AttendanceParticipant[],
  sessionStart: Date,
  sessionEnd: Date,
  presentThresholdPct = 80,
  partialThresholdPct = 20,
): { matched: AttendanceResult[]; unmatched: string[] } {
  const durationMs = sessionEnd.getTime() - sessionStart.getTime();
  if (durationMs <= 0) throw new Error("Session duration must be positive");

  const byEmail = new Map<string, Array<{ start: Date; end: Date }>>();
  const unmatched = new Set<string>();

  for (const participant of participants) {
    const email = participant.email?.trim().toLowerCase();
    if (!email) {
      unmatched.add("missing-email");
      continue;
    }
    const intervals = byEmail.get(email) ?? [];
    intervals.push({
      start: new Date(Math.max(participant.joinedAt.getTime(), sessionStart.getTime())),
      end: new Date(Math.min(participant.leftAt.getTime(), sessionEnd.getTime())),
    });
    byEmail.set(email, intervals);
  }

  const matched = [...byEmail.entries()].map(([email, intervals]) => {
    const participationPct = Math.min(
      100,
      Math.round((mergeDurationMs(intervals) / durationMs) * 10000) / 100,
    );
    const status =
      participationPct >= presentThresholdPct
        ? AttendanceStatus.PRESENT
        : participationPct >= partialThresholdPct
          ? AttendanceStatus.PARTIAL
          : AttendanceStatus.ABSENT;
    return { email, status, participationPct };
  });

  return { matched, unmatched: [...unmatched] };
}
