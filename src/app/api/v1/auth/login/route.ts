import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  sessionCookieOptions,
} from "@/lib/auth/session";
import { loginSchema } from "@/lib/auth/validation";
import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { requiresMfa } from "@/lib/auth/mfa";
import { hashSessionToken } from "@/lib/auth/session";
import { sealText } from "@/lib/security/sealed-text";
import { clearLoginFailures, isLoginBlocked, recordLoginFailure } from "@/lib/auth/rate-limit";

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  try {
    if (await isLoginBlocked(email)) {
      return NextResponse.json({ error: "too_many_attempts" }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ error: "login_unavailable" }, { status: 503 });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (
    !user?.isActive ||
    !user.passwordHash ||
    !verifyPassword(parsed.data.password, user.passwordHash)
  ) {
    try {
      await recordLoginFailure(email);
    } catch {
      return NextResponse.json({ error: "login_unavailable" }, { status: 503 });
    }
    return NextResponse.json({ error: "invalid_credentials" }, { status: 401 });
  }
  try {
    await clearLoginFailures(email);
  } catch {
    return NextResponse.json({ error: "login_unavailable" }, { status: 503 });
  }
  if (!user.emailVerifiedAt)
    return NextResponse.json({ error: "email_unverified" }, { status: 403 });

  const { token, tokenHash } = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  if (requiresMfa(user)) {
    try {
      const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
      const text = sealText(
        `Your SetuCoach sign-in code is ${code}. It expires in 10 minutes. If you did not try to sign in, reset your password.`,
      );
      await prisma.$transaction(
        async (tx) => {
          const recent = await tx.authChallenge.count({
            where: {
              userId: user.id,
              type: "LOGIN_MFA",
              createdAt: { gte: new Date(Date.now() - 15 * 60_000) },
            },
          });
          if (recent >= 5) throw new Error("rate_limit");
          await tx.authChallenge.updateMany({
            where: { userId: user.id, type: "LOGIN_MFA", consumedAt: null },
            data: { consumedAt: new Date() },
          });
          const challenge = await tx.authChallenge.create({
            data: {
              userId: user.id,
              type: "LOGIN_MFA",
              tokenHash,
              codeHash: hashSessionToken(`${token}:${code}`),
              expiresAt: new Date(Date.now() + 10 * 60_000),
            },
          });
          await tx.emailJob.create({
            data: {
              eventId: `mfa:${challenge.id}`,
              recipient: user.email,
              subject: "Your SetuCoach sign-in code",
              text,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return NextResponse.json({ mfaRequired: true, challengeToken: token });
    } catch (error) {
      return NextResponse.json(
        {
          error:
            error instanceof Error && error.message === "rate_limit"
              ? "too_many_codes"
              : "mfa_unavailable",
        },
        { status: error instanceof Error && error.message === "rate_limit" ? 429 : 503 },
      );
    }
  }

  await prisma.$transaction([
    prisma.appSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.appSession.create({ data: { userId: user.id, tokenHash, expiresAt } }),
  ]);

  const response = NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
  response.cookies.set(SESSION_COOKIE, token, {
    ...sessionCookieOptions(),
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}
