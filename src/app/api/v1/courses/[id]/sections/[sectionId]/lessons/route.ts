import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const lessonSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(5000).optional(),
  durationSec: z.number().int().min(0).max(1000000).default(0),
  isPreview: z.boolean().default(false),
});

export async function POST(request: Request, context: { params: Promise<{ id: string; sectionId: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id: courseId, sectionId } = await context.params;
  const parsed = lessonSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_lesson" }, { status: 400 });
  const section = await prisma.courseSection.findFirst({ where: { id: sectionId, courseId }, select: { id: true } });
  if (!section) return NextResponse.json({ error: "section_not_found" }, { status: 404 });
  const last = await prisma.courseLesson.findFirst({ where: { sectionId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const lesson = await prisma.$transaction(async (tx) => {
    const created = await tx.courseLesson.create({ data: { sectionId, ...parsed.data, sortOrder: (last?.sortOrder ?? -1) + 1 } });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "course.lesson.created", entityType: "course_lesson", entityId: created.id, metadata: { courseId, sectionId } } });
    return created;
  });
  return NextResponse.json({ lesson }, { status: 201 });
}
