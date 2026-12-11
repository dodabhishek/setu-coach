import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { safeReturnPath } from "@/lib/auth/client-session";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    // Continue to the public login entry point when the session store is unavailable.
  }
  const params = await searchParams;
  const returnTo = Array.isArray(params.next) ? null : safeReturnPath(params.next);
  if (user) redirect((returnTo ?? (user.role === "STUDENT" ? "/dashboard" : "/admin")) as never);
  const query = returnTo ? `&next=${encodeURIComponent(returnTo)}` : "";
  redirect(`/?auth=login${query}` as never);
}
