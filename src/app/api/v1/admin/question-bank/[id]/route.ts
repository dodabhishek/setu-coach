import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const schema = z.object({ isArchived: z.boolean() }).strict();

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_question_update" }, { status: 400 });
  const { id } = await context.params;
  const current = await prisma.questionBankQuestion.findUnique({ where: { id }, select: { id: true, version: true } });
  if (!current) return NextResponse.json({ error: "question_not_found" }, { status: 404 });
  const question = await prisma.$transaction(async (tx) => {
    const updated = await tx.questionBankQuestion.update({ where: { id }, data: { isArchived: parsed.data.isArchived, version: current.version + 1 } });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: parsed.data.isArchived ? "question_bank.question.archived" : "question_bank.question.restored", entityType: "question_bank_question", entityId: id, metadata: { previousVersion: current.version } } });
    return updated;
  });
  return NextResponse.json({ question: { id: question.id, isArchived: question.isArchived, version: question.version } });
}
