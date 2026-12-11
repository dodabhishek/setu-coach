import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { NotificationChannel, Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const schema = z.object({ title: z.string().trim().min(2).max(200), body: z.string().trim().min(1).max(10000) }).strict();

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_announcement" }, { status: 400 });
  const eventId = `announcement:${randomUUID()}`;
  const result = await prisma.$transaction(async (tx) => {
    const students = await tx.user.findMany({ where: { role: Role.STUDENT, isActive: true }, select: { id: true } });
    const created = await tx.notification.createMany({ data: students.map((student) => ({ userId: student.id, channel: NotificationChannel.IN_APP, eventId, title: parsed.data.title, body: parsed.data.body })) });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "announcement.broadcast", entityType: "announcement", entityId: eventId, metadata: { recipients: students.length, title: parsed.data.title } } });
    return created.count;
  });
  return NextResponse.json({ eventId, recipients: result }, { status: 201 });
}
