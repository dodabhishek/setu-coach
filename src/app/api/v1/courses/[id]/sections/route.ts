import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const sectionSchema = z.object({ title: z.string().trim().min(2).max(160) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id: courseId } = await context.params;
  const parsed = sectionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_section" }, { status: 400 });
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, status: true } });
  if (!course || course.status === "ARCHIVED") return NextResponse.json({ error: "course_unavailable" }, { status: 404 });
  const last = await prisma.courseSection.findFirst({ where: { courseId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
  const section = await prisma.$transaction(async (tx) => {
    const created = await tx.courseSection.create({ data: { courseId, title: parsed.data.title, sortOrder: (last?.sortOrder ?? -1) + 1 } });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "course.section.created", entityType: "course_section", entityId: created.id, metadata: { courseId } } });
    return created;
  });
  return NextResponse.json({ section }, { status: 201 });
}
