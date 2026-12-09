import type { EnrollmentStatus, SessionStatus } from "@prisma/client";

export const learnerSessionStatuses: SessionStatus[] = [
  "SCHEDULED",
  "LIVE",
  "COMPLETED",
  "CANCELLED",
];

export function canViewSession(status: SessionStatus, enrollment: EnrollmentStatus | undefined) {
  return enrollment === "ACTIVE" && learnerSessionStatuses.includes(status);
}

export function safeMeetingUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
