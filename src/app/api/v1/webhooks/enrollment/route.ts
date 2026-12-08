import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { verifyHmacSha256 } from "@/lib/security/hmac";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const env = getEnv();
  const rawBody = await request.text();
  const signature = request.headers.get("x-setucoach-signature");
  const eventId = request.headers.get("x-provider-event-id");
  const timestamp = request.headers.get("x-provider-timestamp");

  if (
    !signature ||
    !eventId ||
    !timestamp ||
    !verifyHmacSha256(rawBody, signature, env.ENROLLMENT_WEBHOOK_SECRET)
  ) {
    return NextResponse.json({ error: "invalid_webhook" }, { status: 401 });
  }

  const ageMs = Math.abs(Date.now() - Number(timestamp) * 1000);
  if (!Number.isFinite(ageMs) || ageMs > 5 * 60 * 1000) {
    return NextResponse.json({ error: "stale_webhook" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const existing = await prisma.webhookEvent.findUnique({
    where: { provider_eventId: { provider: "payment", eventId } },
  });
  if (existing) return NextResponse.json({ status: existing.status, eventId }, { status: 200 });

  await prisma.webhookEvent.create({
    data: { provider: "payment", eventId, signature, payload: payload as object },
  });

  return NextResponse.json({ status: "accepted", eventId }, { status: 202 });
}
