import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { scanAndPromote } from "@/lib/storage/assets";
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await context.params;
  const asset = await prisma.resource.findFirst({
    where: { id, session: { cohort: { status: { not: "ARCHIVED" } } } },
  });
  if (!asset) return NextResponse.json({ error: "asset_unavailable" }, { status: 404 });
  if (asset.status === "READY") return NextResponse.json({ status: "ready" });
  try {
    const key = `ready/${randomUUID()}`;
    await scanAndPromote(asset.storageKey, key, asset.mimeType, asset.byteSize);
    await prisma.$transaction(async (tx) => {
      const updated = await tx.resource.updateMany({
        where: { id, status: "QUARANTINED" },
        data: { status: "READY", storageKey: key },
      });
      if (!updated.count) throw new Error("conflict");
      if (asset.mimeType === "video/mp4")
        await tx.learningSession.update({
          where: { id: asset.sessionId },
          data: { videoAssetId: key, videoDurationSec: asset.durationSec },
        });
      await tx.auditEvent.create({
        data: {
          actorId: actor.id,
          action: "asset.published",
          entityType: "Resource",
          entityId: id,
        },
      });
    });
    return NextResponse.json({ status: "ready" });
  } catch {
    return NextResponse.json({ error: "asset_not_verified" }, { status: 503 });
  }
}
