import { Role } from "@prisma/client";
import { getCurrentUser } from "./request";
import { hasRole } from "@/lib/rbac";

export async function requireRole(allowedRoles: readonly Role[]) {
  const user = await getCurrentUser();
  if (!user || !hasRole(user.role, allowedRoles)) return null;
  return user;
}
