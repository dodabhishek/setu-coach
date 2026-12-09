import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { issueCertificateSchema } from "@/lib/certificates/validation";
import { recordAuditEvent } from "@/lib/audit/record";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id: cohortId } = await context.params;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = issueCertificateSchema.safeParse(input);
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_certificate_request" }, { status: 400 });

  const existing = await prisma.certificate.findUnique({
    where: { userId_cohortId: { userId: parsed.data.userId, cohortId } },
  });
  if (existing)
    return NextResponse.json(
      { error: "certificate_exists", certificate: existing },
      { status: 409 },
    );
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId, userId: parsed.data.userId } },
  });
  if (!enrollment || enrollment.status !== "ACTIVE")
    return NextResponse.json({ error: "active_enrollment_required" }, { status: 409 });

  const certificate = await prisma.certificate.create({
    data: {
      userId: parsed.data.userId,
      cohortId,
      verificationId: randomBytes(18).toString("base64url"),
    },
  });
  await recordAuditEvent({
    actorId: actor.id,
    action: "certificate.issued",
    entityType: "Certificate",
    entityId: certificate.id,
    metadata: { cohortId, userId: parsed.data.userId },
  });
  return NextResponse.json({ certificate }, { status: 201 });
}
