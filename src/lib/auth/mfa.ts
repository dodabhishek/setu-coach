import type { Role } from "@prisma/client";
export function requiresMfa(user: { role: Role; mfaEnabled: boolean }) {
  return user.role !== "STUDENT" || user.mfaEnabled;
}
