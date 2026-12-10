import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const LOGIN_WINDOW_MS = 15 * 60_000;
export const LOGIN_FAILURE_LIMIT = 5;
export const LOGIN_BLOCK_MS = 15 * 60_000;

function keyHash(email: string) {
  return createHash("sha256").update(`login:${email.trim().toLowerCase()}`).digest("hex");
}

export async function isLoginBlocked(email: string) {
  const record = await prisma.authRateLimit.findUnique({ where: { keyHash: keyHash(email) } });
  return Boolean(record?.blockedUntil && record.blockedUntil > new Date());
}

export async function recordLoginFailure(email: string) {
  const now = new Date();
  const hash = keyHash(email);
  await prisma.$transaction(
    async (tx) => {
      const existing = await tx.authRateLimit.findUnique({ where: { keyHash: hash } });
      if (!existing || existing.windowStartedAt.getTime() + LOGIN_WINDOW_MS <= now.getTime()) {
        await tx.authRateLimit.upsert({
          where: { keyHash: hash },
          create: { keyHash: hash, windowStartedAt: now, failures: 1 },
          update: { windowStartedAt: now, failures: 1, blockedUntil: null },
        });
        return;
      }
      const failures = existing.failures + 1;
      await tx.authRateLimit.update({
        where: { keyHash: hash },
        data: {
          failures,
          blockedUntil:
            failures >= LOGIN_FAILURE_LIMIT
              ? new Date(now.getTime() + LOGIN_BLOCK_MS)
              : existing.blockedUntil,
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function clearLoginFailures(email: string) {
  await prisma.authRateLimit.deleteMany({ where: { keyHash: keyHash(email) } });
}
