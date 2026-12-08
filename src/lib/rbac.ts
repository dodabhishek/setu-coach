import { Role } from "@prisma/client";

export const permissions = {
  manageTenant: [Role.SUPER_ADMIN],
  publishContent: [Role.SUPER_ADMIN],
  manageSessions: [Role.SUPER_ADMIN, Role.COACH],
  reviewSubmissions: [Role.SUPER_ADMIN, Role.COACH, Role.TA],
  finalizeGrades: [Role.SUPER_ADMIN, Role.COACH],
  viewLearnerContent: [Role.SUPER_ADMIN, Role.COACH, Role.TA, Role.STUDENT],
} as const;

export function hasRole(userRole: Role, allowed: readonly Role[]): boolean {
  return allowed.includes(userRole);
}
