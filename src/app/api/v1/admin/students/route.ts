import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma";

const schema = z.object({ name: z.string().trim().min(2).max(120), email: z.string().trim().email().max(320), password: z.string().min(12).max(128) }).strict();

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_student" }, { status: 400 });
  try {
    const student = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({ data: { name: parsed.data.name, email: parsed.data.email.toLowerCase(), passwordHash: hashPassword(parsed.data.password), emailVerifiedAt: new Date(), role: Role.STUDENT } });
      await tx.auditEvent.create({ data: { actorId: actor.id, action: "student.created", entityType: "user", entityId: created.id, metadata: { role: Role.STUDENT } } });
      return created;
    });
    return NextResponse.json({ student: { id: student.id, name: student.name, email: student.email } }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "email_exists" }, { status: 409 });
    return NextResponse.json({ error: "student_creation_unavailable" }, { status: 503 });
  }
}
