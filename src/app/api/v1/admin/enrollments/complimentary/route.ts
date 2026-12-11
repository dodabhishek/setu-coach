import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const schema = z.object({ userId: z.string().min(1), courseId: z.string().min(1) }).strict();

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_enrollment" }, { status: 400 });
  const [student, course] = await Promise.all([
    prisma.user.findFirst({ where: { id: parsed.data.userId, role: "STUDENT", isActive: true }, select: { id: true } }),
    prisma.course.findFirst({ where: { id: parsed.data.courseId, status: "PUBLISHED" }, select: { id: true } }),
  ]);
  if (!student || !course) return NextResponse.json({ error: "student_or_course_unavailable" }, { status: 404 });
  const enrollment = await prisma.$transaction(async (tx) => {
    const result = await tx.marketplaceEnrollment.upsert({
      where: { userId_courseId: { userId: student.id, courseId: course.id } },
      create: { userId: student.id, courseId: course.id, type: "COMPLIMENTARY", status: "ACTIVE" },
      update: { status: "ACTIVE" },
    });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "enrollment.complimentary_granted", entityType: "marketplace_enrollment", entityId: result.id, metadata: { userId: student.id, courseId: course.id } } });
    return result;
  });
  return NextResponse.json({ enrollment }, { status: 201 });
}
