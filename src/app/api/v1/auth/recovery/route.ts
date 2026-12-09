import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashSessionToken } from "@/lib/auth/session";
import { sealText } from "@/lib/security/sealed-text";

const schema = z.object({ email: z.string().trim().email().max(320) });
export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  try {
    if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)
      throw new Error("Configure AUTH_SECRET");
    const base = new URL(process.env.APP_URL ?? "");
    if (
      !["https:", "http:"].includes(base.protocol) ||
      (process.env.NODE_ENV === "production" && base.protocol !== "https:")
    )
      throw new Error("Invalid application URL");
    await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
          select: { id: true, isActive: true },
        });
        if (!user?.isActive) return;
        const recent = await tx.authChallenge.count({
          where: {
            userId: user.id,
            type: "PASSWORD_RESET",
            createdAt: { gte: new Date(Date.now() - 15 * 60_000) },
          },
        });
        if (recent >= 3) return;
        const token = randomBytes(32).toString("base64url");
        const challenge = await tx.authChallenge.create({
          data: {
            userId: user.id,
            type: "PASSWORD_RESET",
            tokenHash: hashSessionToken(token),
            expiresAt: new Date(Date.now() + 15 * 60_000),
          },
        });
        const url = new URL("/reset-password", base);
        url.hash = `token=${token}`;
        await tx.emailJob.create({
          data: {
            eventId: `password-reset:${challenge.id}`,
            recipient: parsed.data.email.toLowerCase(),
            subject: "Reset your SetuCoach password",
            text: sealText(
              `Use this link within 15 minutes to set your password: ${url.href}\nIf you did not request this, ignore this message.`,
            ),
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034"))
      return NextResponse.json({ error: "recovery_unavailable" }, { status: 503 });
  }
  return NextResponse.json({ status: "accepted" }, { status: 202 });
}
