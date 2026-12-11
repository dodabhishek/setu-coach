import { Role } from "@prisma/client";
import { getCurrentUser } from "./request";

/** Backend-only guard for every administrative operation. */
export async function requireSuperAdmin() {
  const user = await getCurrentUser();
  return user?.role === Role.SUPER_ADMIN ? user : null;
}
