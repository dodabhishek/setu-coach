import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { issueCertificateSchema } from "@/lib/certificates/validation";
import { loadLearnerProgress } from "@/lib/progress/load";
import { queueLearningEmail } from "@/lib/notifications/email";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = issueCertificateSchema.safeParse(input);
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_certificate_request" }, { status: 400 });
  const { id: cohortId } = await context.params;
  try {
    const certificate = await prisma.$transaction(
      async (tx) => {
        const enrollment = await tx.cohortEnrollment.findUnique({
          where: { cohortId_userId: { cohortId, userId: parsed.data.userId } },
        });
        if (enrollment?.status !== "ACTIVE") throw new Error("active_enrollment_required");
        const report = await loadLearnerProgress(cohortId, parsed.data.userId, tx);
        if (!report?.eligible) throw new Error("completion_requirements_not_met");
        const certificate = await tx.certificate.create({
          data: {
            cohortId,
            userId: parsed.data.userId,
            verificationId: randomBytes(18).toString("base64url"),
          },
        });
        await tx.auditEvent.create({
          data: {
            actorId: actor.id,
            action: "certificate.issued",
            entityType: "Certificate",
            entityId: certificate.id,
            metadata: { cohortId, userId: parsed.data.userId },
          },
        });
        await tx.notification.create({
          data: {
            userId: parsed.data.userId,
            channel: "IN_APP",
            eventId: `certificate:${certificate.id}`,
            title: "Your certificate is ready",
            body: "Open your certificate library to view and download your certificate.",
          },
        });
        await queueLearningEmail(tx, {
          userId: parsed.data.userId,
          eventId: `certificate:${certificate.id}`,
          subject: "Your certificate is ready",
          text: "Sign in to SetuCoach and open your certificate library to download your certificate.",
        });
        return certificate;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 },
    );
    return NextResponse.json({ certificate }, { status: 201 });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (["active_enrollment_required", "completion_requirements_not_met"].includes(reason))
      return NextResponse.json({ error: reason }, { status: 409 });
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(error.code)
    )
      return NextResponse.json({ error: "certificate_conflict" }, { status: 409 });
    return NextResponse.json({ error: "issuance_failed" }, { status: 503 });
  }
}
