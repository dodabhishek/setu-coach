import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const schema = z.object({ isActive: z.boolean() }).strict();

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_student_update" }, { status: 400 });
  const { id } = await context.params;
  const current = await prisma.user.findFirst({ where: { id, role: Role.STUDENT }, select: { id: true, isActive: true } });
  if (!current) return NextResponse.json({ error: "student_not_found" }, { status: 404 });
  const student = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({ where: { id }, data: { isActive: parsed.data.isActive } });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: parsed.data.isActive ? "student.activated" : "student.deactivated", entityType: "user", entityId: id, metadata: { previousStatus: current.isActive, isActive: parsed.data.isActive } } });
    return updated;
  });
  return NextResponse.json({ student: { id: student.id, isActive: student.isActive } });
}
