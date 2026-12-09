import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { hashSessionToken } from "./session";
import { sealText } from "@/lib/security/sealed-text";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export async function queueEmailVerification(
  tx: Prisma.TransactionClient,
  userId: string,
  email: string,
  name: string,
  base: URL,
) {
  const recent = await tx.authChallenge.count({
    where: {
      userId,
      type: "EMAIL_VERIFICATION",
      createdAt: { gte: new Date(Date.now() - 15 * 60_000) },
    },
  });
  if (recent >= 3) return false;
  await tx.authChallenge.updateMany({
    where: { userId, type: "EMAIL_VERIFICATION", consumedAt: null },
    data: { consumedAt: new Date() },
  });
  const token = randomBytes(32).toString("base64url");
  const challenge = await tx.authChallenge.create({
    data: {
      userId,
      type: "EMAIL_VERIFICATION",
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    },
  });
  const url = new URL("/verify-email", base);
  url.hash = `token=${token}`;
  await tx.emailJob.create({
    data: {
      eventId: `email-verification:${challenge.id}`,
      recipient: email,
      subject: "Verify your SetuCoach email",
      text: sealText(
        `Hi ${name},\n\nVerify your SetuCoach email within 24 hours: ${url.href}\n\nIf you did not create this account, ignore this message.`,
      ),
    },
  });
  return true;
}

export function authOrigin() {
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
