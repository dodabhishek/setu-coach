import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { revokeCertificateSchema } from "@/lib/certificates/validation";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = revokeCertificateSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_reason" }, { status: 400 });
  const { id } = await context.params;
  try {
    await prisma.$transaction(async (tx) => {
      const certificate = await tx.certificate.findUnique({ where: { id } });
      if (!certificate) throw new Error("unavailable");
      const updated = await tx.certificate.updateMany({
        where: { id, status: "ISSUED" },
        data: { status: "REVOKED", revokedAt: new Date(), revokedReason: parsed.data.reason },
      });
      if (!updated.count) throw new Error("unavailable");
      await tx.auditEvent.create({
        data: {
          actorId: actor.id,
          action: "certificate.revoked",
          entityType: "Certificate",
          entityId: id,
          metadata: { reason: parsed.data.reason },
        },
      });
      await tx.notification.create({
        data: {
          userId: certificate.userId,
          channel: "IN_APP",
          eventId: `certificate-revoked:${id}`,
          title: "Certificate revoked",
          body: "Your certificate has been revoked. Contact your coach for more information.",
        },
      });
    });
    return NextResponse.json({ status: "revoked" });
  } catch (error) {
    return NextResponse.json(
      { error: "revocation_failed" },
      { status: error instanceof Error && error.message === "unavailable" ? 404 : 503 },
    );
  }
}
