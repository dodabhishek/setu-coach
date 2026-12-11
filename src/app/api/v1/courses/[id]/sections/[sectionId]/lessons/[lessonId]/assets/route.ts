import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { assetSchema, uploadForm } from "@/lib/storage/assets";

export async function POST(request: Request, context: { params: Promise<{ id: string; sectionId: string; lessonId: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = assetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_asset" }, { status: 400 });
  const { id: courseId, sectionId, lessonId } = await context.params;
  const lesson = await prisma.courseLesson.findFirst({ where: { id: lessonId, sectionId, section: { courseId, course: { status: { not: "ARCHIVED" } } } }, select: { id: true } });
  if (!lesson) return NextResponse.json({ error: "lesson_unavailable" }, { status: 404 });
  try {
    const storageKey = `quarantine/course-lessons/${randomUUID()}`;
    const upload = await uploadForm(storageKey, parsed.data.mimeType, parsed.data.byteSize);
    const resource = await prisma.courseLessonResource.create({ data: { lessonId, name: parsed.data.name, storageKey, mimeType: parsed.data.mimeType, byteSize: parsed.data.byteSize, durationSec: parsed.data.durationSec }, select: { id: true } });
    await prisma.auditEvent.create({ data: { actorId: actor.id, action: "course.lesson.resource.created", entityType: "course_lesson_resource", entityId: resource.id, metadata: { courseId, sectionId, lessonId } } });
    return NextResponse.json({ resourceId: resource.id, upload }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "upload_unavailable" }, { status: 503 });
  }
}
