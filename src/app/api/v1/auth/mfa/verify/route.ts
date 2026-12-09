import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  hashSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  sessionCookieOptions,
} from "@/lib/auth/session";
const schema = z.object({
  challengeToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code: z.string().regex(/^\d{6}$/),
});
export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  const session = createSessionToken();
  try {
    const verified = await prisma.$transaction(async (tx) => {
      const challenge = await tx.authChallenge.findUnique({
        where: { tokenHash: hashSessionToken(parsed.data.challengeToken) },
        include: { user: { select: { isActive: true } } },
      });
      if (
        !challenge ||
        challenge.type !== "LOGIN_MFA" ||
        challenge.consumedAt ||
        challenge.expiresAt <= new Date() ||
        !challenge.user.isActive ||
        !challenge.codeHash
      )
        return false;
      const attempted = await tx.authChallenge.updateMany({
        where: {
          id: challenge.id,
          attempts: challenge.attempts,
          consumedAt: null,
          expiresAt: { gt: new Date() },
          AND: { attempts: { lt: 5 } },
        },
        data: { attempts: { increment: 1 } },
      });
      if (!attempted.count) return false;
      const actual = Buffer.from(
        hashSessionToken(`${parsed.data.challengeToken}:${parsed.data.code}`),
        "hex",
      );
      const expected = Buffer.from(challenge.codeHash, "hex");
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
      await tx.authChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      });
      await tx.appSession.updateMany({
        where: { userId: challenge.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.appSession.create({
        data: {
          userId: challenge.userId,
          tokenHash: session.tokenHash,
          expiresAt: new Date(Date.now() + SESSION_TTL_SECONDS * 1000),
          mfaVerifiedAt: new Date(),
        },
      });
      await tx.auditEvent.create({
        data: {
          actorId: challenge.userId,
          action: "mfa.verified",
          entityType: "User",
          entityId: challenge.userId,
        },
      });
      return true;
    });
    if (!verified) return NextResponse.json({ error: "invalid_or_expired_code" }, { status: 401 });
    const response = NextResponse.json({ status: "authenticated" });
    response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions());
    return response;
  } catch {
    return NextResponse.json({ error: "verification_unavailable" }, { status: 503 });
  }
}
