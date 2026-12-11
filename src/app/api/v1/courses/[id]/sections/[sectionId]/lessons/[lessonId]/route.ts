import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  durationSec: z.number().int().min(0).max(1000000).optional(),
  isPreview: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: { params: Promise<{ id: string; sectionId: string; lessonId: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id: courseId, sectionId, lessonId } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_lesson" }, { status: 400 });
  const lesson = await prisma.courseLesson.findFirst({ where: { id: lessonId, sectionId, section: { courseId } }, select: { id: true } });
  if (!lesson) return NextResponse.json({ error: "lesson_not_found" }, { status: 404 });
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.courseLesson.update({ where: { id: lessonId }, data: parsed.data });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "course.lesson.updated", entityType: "course_lesson", entityId: lessonId, metadata: { courseId, sectionId } } });
    return result;
  });
  return NextResponse.json({ lesson: updated });
}
