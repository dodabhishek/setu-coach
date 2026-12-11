import { z } from "zod";

const identitySchema = z.object({
  user: z.object({ role: z.enum(["STUDENT", "SUPER_ADMIN"]) }),
});

export function safeReturnPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return null;
  }
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || decoded.includes("\\")) return null;
  } catch {
    return null;
  }
  return value;
}

// Resolve identity from the session endpoint for both password and MFA logins.
export async function authenticatedDestination(
  fetcher: typeof fetch = fetch,
  returnTo?: string | null,
) {
  const response = await fetcher("/api/v1/auth/me", { cache: "no-store" });
  if (!response.ok) throw new Error("Your session could not be confirmed. Please sign in again.");
  const parsed = identitySchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("Your account role could not be confirmed.");
  return (
    safeReturnPath(returnTo) ??
    (parsed.data.user.role === "STUDENT" ? ("/dashboard" as const) : ("/admin" as const))
  );
}

export async function endSession(fetcher: typeof fetch = fetch) {
  const response = await fetcher("/api/v1/auth/logout", { method: "POST" });
  if (!response.ok) throw new Error("Could not sign out. Please try again.");
}
