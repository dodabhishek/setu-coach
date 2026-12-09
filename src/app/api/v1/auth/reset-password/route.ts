import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";

const schema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: z.string().min(12).max(128),
});
export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_reset" }, { status: 400 });
  const tokenHash = hashSessionToken(parsed.data.token);
  try {
    await prisma.$transaction(async (tx) => {
      const challenge = await tx.authChallenge.findUnique({
        where: { tokenHash },
        include: { user: { select: { isActive: true } } },
      });
      if (
        !challenge ||
        challenge.type !== "PASSWORD_RESET" ||
        challenge.consumedAt ||
        challenge.expiresAt <= new Date() ||
        !challenge.user.isActive
      )
        throw new Error("invalid_reset");
      const used = await tx.authChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null, expiresAt: { gt: new Date() } },
        data: { consumedAt: new Date() },
      });
      if (!used.count) throw new Error("invalid_reset");
      await tx.user.update({
        where: { id: challenge.userId },
        data: { passwordHash: hashPassword(parsed.data.password), emailVerifiedAt: new Date() },
      });
      await tx.appSession.updateMany({
        where: { userId: challenge.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.authChallenge.updateMany({
        where: { userId: challenge.userId, type: "PASSWORD_RESET", consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await tx.auditEvent.create({
        data: {
          actorId: challenge.userId,
          action: "password.reset",
          entityType: "User",
          entityId: challenge.userId,
        },
      });
    });
  } catch (error) {
    return NextResponse.json(
      { error: "reset_failed" },
      { status: error instanceof Error && error.message === "invalid_reset" ? 400 : 503 },
    );
  }
  const response = NextResponse.json({ status: "reset" });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", expires: new Date(0) });
  return response;
}
