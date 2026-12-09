import type { SessionStatus } from "@prisma/client";

export const sessionTransitions: Record<SessionStatus, readonly SessionStatus[]> = {
  DRAFT: ["SCHEDULED", "CANCELLED"],
  SCHEDULED: ["LIVE", "COMPLETED", "CANCELLED"],
  LIVE: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: ["SCHEDULED"],
};
export function canTransitionSession(from: SessionStatus, to: SessionStatus) {
  return sessionTransitions[from].includes(to);
}
