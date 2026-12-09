import type { EnrollmentStatus } from "@prisma/client";

const transitions: Record<EnrollmentStatus, readonly EnrollmentStatus[]> = {
  PENDING: ["ACTIVE", "WITHDRAWN"],
  ACTIVE: ["SUSPENDED", "WITHDRAWN"],
  SUSPENDED: ["ACTIVE", "WITHDRAWN"],
  WAITLISTED: ["ACTIVE", "WITHDRAWN"],
  WITHDRAWN: [],
  COMPLETED: [],
};

export function canChangeEnrollment(from: EnrollmentStatus, to: EnrollmentStatus) {
  return transitions[from].includes(to);
}

export function hasEnrollmentCapacity(capacity: number | null, otherOccupied: number) {
  return capacity === null || otherOccupied < capacity;
}
