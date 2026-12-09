import type { Role } from "@prisma/client";
export function requiresMfa(user: { role: Role; mfaEnabled: boolean }) {
  if (process.env.NODE_ENV === "development" && process.env.DISABLE_MFA_FOR_TESTING === "true") {
    return false;
  }
  return user.role !== "STUDENT" || user.mfaEnabled;
}
