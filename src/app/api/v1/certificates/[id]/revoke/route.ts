import { NextResponse } from "next/server";
import { CertificateStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { revokeCertificateSchema } from "@/lib/certificates/validation";
import { recordAuditEvent } from "@/lib/audit/record";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await context.params;
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = revokeCertificateSchema.safeParse(input);
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_revoke_request" }, { status: 400 });

  const updated = await prisma.certificate.updateMany({
    where: { id, status: CertificateStatus.ISSUED },
    data: {
      status: CertificateStatus.REVOKED,
      revokedAt: new Date(),
      revokedReason: parsed.data.reason,
    },
  });
  if (updated.count !== 1)
    return NextResponse.json({ error: "certificate_not_found_or_revoked" }, { status: 404 });
  await recordAuditEvent({
    actorId: actor.id,
    action: "certificate.revoked",
    entityType: "Certificate",
    entityId: id,
    metadata: { reason: parsed.data.reason },
  });
  return NextResponse.json({ status: "revoked" });
}
