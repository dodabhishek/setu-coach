import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { verifyHmacSha256 } from "@/lib/security/hmac";
import { prisma } from "@/lib/prisma";
import { enrollmentPayloadSchema } from "@/lib/enrollment/validation";
import { recordAuditEvent } from "@/lib/audit/record";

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

  const parsed = enrollmentPayloadSchema.safeParse(payload);
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_enrollment_payload" }, { status: 400 });

  const existing = await prisma.webhookEvent.findUnique({
    where: { provider_eventId: { provider: "payment", eventId } },
  });
  if (existing) return NextResponse.json({ status: existing.status, eventId }, { status: 200 });

  try {
    const result = await prisma.$transaction(async (transaction) => {
      const mapping = await transaction.enrollmentProductMapping.findUnique({
        where: { provider_productId: { provider: "payment", productId: parsed.data.productId } },
      });
      if (!mapping || !mapping.isActive) throw new Error("PRODUCT_MAPPING_NOT_FOUND");
      const cohort = await transaction.cohort.findUnique({
        where: { id: mapping.cohortId },
        select: { id: true, capacity: true },
      });
      if (!cohort) throw new Error("COHORT_NOT_FOUND");

      await transaction.webhookEvent.create({
        data: {
          provider: "payment",
          eventId,
          signature,
          payload: payload as object,
          status: "PROCESSING",
        },
      });
      const user = await transaction.user.upsert({
        where: { email: parsed.data.email.toLowerCase() },
        create: { email: parsed.data.email.toLowerCase(), name: parsed.data.name },
        update: {},
      });
      const existingEnrollment = await transaction.cohortEnrollment.findUnique({
        where: { cohortId_userId: { cohortId: cohort.id, userId: user.id } },
      });
      if (existingEnrollment)
        return {
          userId: user.id,
          enrollmentId: existingEnrollment.id,
          status: existingEnrollment.status,
        };

      const occupied = await transaction.cohortEnrollment.count({
        where: { cohortId: cohort.id, status: { in: ["ACTIVE", "PENDING"] } },
      });
      const status =
        cohort.capacity !== null && occupied >= cohort.capacity ? "WAITLISTED" : "PENDING";
      const enrollment = await transaction.cohortEnrollment.create({
        data: { cohortId: cohort.id, userId: user.id, status, source: "payment_webhook" },
      });
      await transaction.webhookEvent.update({
        where: { provider_eventId: { provider: "payment", eventId } },
        data: { status: "PROCESSED", processedAt: new Date() },
      });
      return { userId: user.id, enrollmentId: enrollment.id, status: enrollment.status };
    });
    await recordAuditEvent({
      action: "enrollment.provisioned",
      entityType: "CohortEnrollment",
      entityId: result.enrollmentId,
      metadata: { eventId, userId: result.userId, status: result.status },
    });
    return NextResponse.json({ status: "accepted", eventId, enrollment: result }, { status: 202 });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "PROVISIONING_FAILED";
    if (["PRODUCT_MAPPING_NOT_FOUND", "COHORT_NOT_FOUND"].includes(reason))
      return NextResponse.json({ error: reason.toLowerCase() }, { status: 422 });
    if (reason.includes("Unique constraint"))
      return NextResponse.json({ status: "duplicate", eventId }, { status: 200 });
    return NextResponse.json({ error: "provisioning_failed" }, { status: 503 });
  }
}
