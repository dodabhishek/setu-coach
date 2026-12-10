import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { hashSessionToken } from "./session";
import { sealText } from "@/lib/security/sealed-text";

export function recoveryOrigin() {
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32)
    throw new Error("Configure AUTH_SECRET");
  const base = new URL(process.env.APP_URL ?? "");
  if (
    !["https:", "http:"].includes(base.protocol) ||
    (process.env.NODE_ENV === "production" && base.protocol !== "https:")
  )
    throw new Error("Invalid application URL");
  return base;
}
export async function queuePasswordSetup(
  tx: Prisma.TransactionClient,
  userId: string,
  email: string,
  base: URL,
) {
  const recent = await tx.authChallenge.count({
    where: {
      userId,
      type: "PASSWORD_RESET",
      createdAt: { gte: new Date(Date.now() - 15 * 60_000) },
    },
  });
  if (recent >= 3) return false;
  await tx.authChallenge.updateMany({
    where: { userId, type: "PASSWORD_RESET", consumedAt: null },
    data: { consumedAt: new Date() },
  });
  const token = randomBytes(32).toString("base64url");
  const challenge = await tx.authChallenge.create({
    data: {
      userId,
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
      recipient: email,
      subject: "Set or reset your SetuCoach password",
      text: sealText(
        `Use this link within 15 minutes to set your password: ${url.href}\nIf you did not request this, ignore this message.`,
      ),
    },
  });
  return true;
}
