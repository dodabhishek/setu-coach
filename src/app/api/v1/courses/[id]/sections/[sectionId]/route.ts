import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const updateSchema = z.object({ title: z.string().trim().min(2).max(160).optional(), sortOrder: z.number().int().min(0).optional() }).strict().refine((value) => value.title !== undefined || value.sortOrder !== undefined);

export async function PATCH(request: Request, context: { params: Promise<{ id: string; sectionId: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id: courseId, sectionId } = await context.params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_section" }, { status: 400 });
  const section = await prisma.courseSection.findFirst({ where: { id: sectionId, courseId }, select: { id: true } });
  if (!section) return NextResponse.json({ error: "section_not_found" }, { status: 404 });
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.courseSection.update({ where: { id: sectionId }, data: parsed.data });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "course.section.updated", entityType: "course_section", entityId: sectionId, metadata: { courseId } } });
    return result;
  });
  return NextResponse.json({ section: updated });
}
