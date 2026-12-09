import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { SESSION_COOKIE } from "@/lib/auth/session";
const schema = z.object({ enabled: z.boolean(), password: z.string().min(1).max(128) });
export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  if (user.role !== "STUDENT" && !parsed.data.enabled)
    return NextResponse.json({ error: "mfa_required" }, { status: 403 });
  if (!user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash))
    return NextResponse.json({ error: "invalid_credentials" }, { status: 403 });
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { mfaEnabled: parsed.data.enabled } });
    await tx.appSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.auditEvent.create({
      data: {
        actorId: user.id,
        action: "mfa.preference_changed",
        entityType: "User",
        entityId: user.id,
        metadata: { enabled: parsed.data.enabled },
      },
    });
  });
  const response = NextResponse.json({ status: "sign_in_required" });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
  return response;
}
