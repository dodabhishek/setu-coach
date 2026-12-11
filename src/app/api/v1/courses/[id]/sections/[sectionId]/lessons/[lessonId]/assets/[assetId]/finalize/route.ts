import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { scanAndPromote } from "@/lib/storage/assets";

export async function POST(_request: Request, context: { params: Promise<{ id: string; sectionId: string; lessonId: string; assetId: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id: courseId, sectionId, lessonId, assetId } = await context.params;
  const asset = await prisma.courseLessonResource.findFirst({ where: { id: assetId, lessonId, lesson: { sectionId, section: { courseId } } } });
  if (!asset) return NextResponse.json({ error: "asset_unavailable" }, { status: 404 });
  if (asset.status === "READY") return NextResponse.json({ status: "ready" });
  try {
    const storageKey = `ready/course-lessons/${randomUUID()}`;
    await scanAndPromote(asset.storageKey, storageKey, asset.mimeType, asset.byteSize);
    await prisma.$transaction(async (tx) => {
      const updated = await tx.courseLessonResource.updateMany({ where: { id: assetId, status: "QUARANTINED" }, data: { status: "READY", storageKey } });
      if (!updated.count) throw new Error("conflict");
      await tx.auditEvent.create({ data: { actorId: actor.id, action: "course.lesson.resource.published", entityType: "course_lesson_resource", entityId: assetId, metadata: { courseId, sectionId, lessonId } } });
    });
    return NextResponse.json({ status: "ready" });
  } catch {
    return NextResponse.json({ error: "asset_not_verified" }, { status: 503 });
  }
}
