import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashSessionToken } from "@/lib/auth/session";
import { z } from "zod";

const schema = z.object({ token: z.string().min(32).max(100) });

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_verification" }, { status: 400 });
  try {
    const challenge = await prisma.authChallenge.findUnique({
      where: { tokenHash: hashSessionToken(parsed.data.token) },
      include: { user: { select: { isActive: true, emailVerifiedAt: true } } },
    });
    if (
      !challenge ||
      challenge.type !== "EMAIL_VERIFICATION" ||
      challenge.consumedAt ||
      challenge.expiresAt <= new Date() ||
      !challenge.user.isActive
    )
      return NextResponse.json({ error: "invalid_or_expired_verification" }, { status: 400 });
    const used = await prisma.$transaction(async (tx) => {
      const result = await tx.authChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null, expiresAt: { gt: new Date() } },
        data: { consumedAt: new Date() },
      });
      if (!result.count) return false;
      await tx.user.update({
        where: { id: challenge.userId },
        data: { emailVerifiedAt: new Date() },
      });
      return true;
    });
    if (!used)
      return NextResponse.json({ error: "invalid_or_expired_verification" }, { status: 400 });
    return NextResponse.json({ status: "verified" });
  } catch {
    return NextResponse.json({ error: "verification_unavailable" }, { status: 503 });
  }
}
