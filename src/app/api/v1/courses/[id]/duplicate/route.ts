import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await context.params;
  const source = await prisma.course.findUnique({ where: { id }, include: { sections: { orderBy: { sortOrder: "asc" }, include: { lessons: { orderBy: { sortOrder: "asc" } } } } } });
  if (!source || source.status === "ARCHIVED") return NextResponse.json({ error: "course_unavailable" }, { status: 404 });
  let slug = `${source.slug}-copy`;
  let suffix = 2;
  while (await prisma.course.findUnique({ where: { slug }, select: { id: true } })) slug = `${source.slug}-copy-${suffix++}`;
  try {
    const duplicate = await prisma.$transaction(async (tx) => {
      const created = await tx.course.create({ data: { title: `${source.title} copy`, slug, description: source.description, status: "DRAFT", thumbnailUrl: source.thumbnailUrl, category: source.category, level: source.level, priceCents: source.priceCents, originalPriceCents: source.originalPriceCents, durationMinutes: source.durationMinutes, targetAudience: source.targetAudience, prerequisites: source.prerequisites, ...(source.learningOutcomes === null ? {} : { learningOutcomes: source.learningOutcomes }), instructorId: source.instructorId } });
      for (const section of source.sections) {
        const createdSection = await tx.courseSection.create({ data: { courseId: created.id, title: section.title, sortOrder: section.sortOrder } });
        if (section.lessons.length) await tx.courseLesson.createMany({ data: section.lessons.map((lesson) => ({ sectionId: createdSection.id, title: lesson.title, description: lesson.description, durationSec: lesson.durationSec, isPreview: lesson.isPreview, sortOrder: lesson.sortOrder })) });
      }
      await tx.auditEvent.create({ data: { actorId: actor.id, action: "course.duplicated", entityType: "course", entityId: created.id, metadata: { sourceCourseId: source.id } } });
      return created;
    });
    return NextResponse.json({ course: duplicate }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "course_slug_exists" }, { status: 409 });
    return NextResponse.json({ error: "course_duplicate_unavailable" }, { status: 503 });
  }
}
