import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const schema = z.object({ prompt: z.string().trim().min(1).max(5000), type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER", "NUMERICAL"]), options: z.array(z.string().trim().min(1).max(1000)).max(8).default([]), answer: z.string().trim().min(1).max(2000), explanation: z.string().trim().max(5000).optional(), subject: z.string().trim().max(120).optional(), topic: z.string().trim().max(120).optional(), difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"), marks: z.number().int().positive().max(100).default(1), tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]) }).superRefine((value, context) => { if (["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE"].includes(value.type) && value.options.length < 2) context.addIssue({ code: z.ZodIssueCode.custom, path: ["options"], message: "Choice questions require at least two options" }); });

export async function GET(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim();
  const subject = url.searchParams.get("subject")?.trim();
  const difficulty = url.searchParams.get("difficulty")?.trim();
  const questions = await prisma.questionBankQuestion.findMany({ where: { isArchived: false, ...(query ? { prompt: { contains: query, mode: "insensitive" } } : {}), ...(subject ? { subject } : {}), ...(difficulty ? { difficulty } : {}) }, orderBy: { updatedAt: "desc" }, take: 200, select: { id: true, prompt: true, type: true, options: true, explanation: true, subject: true, topic: true, difficulty: true, marks: true, tags: true, version: true, updatedAt: true } });
  return NextResponse.json({ questions });
}

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_question" }, { status: 400 });
  const duplicate = await prisma.questionBankQuestion.findFirst({ where: { isArchived: false, prompt: { equals: parsed.data.prompt, mode: "insensitive" } }, select: { id: true } });
  if (duplicate) return NextResponse.json({ error: "duplicate_question" }, { status: 409 });
  const question = await prisma.$transaction(async (tx) => {
    const created = await tx.questionBankQuestion.create({ data: { createdById: actor.id, ...parsed.data, answer: parsed.data.answer, options: parsed.data.options, tags: parsed.data.tags } });
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "question_bank.question.created", entityType: "question_bank_question", entityId: created.id } });
    return created;
  });
  return NextResponse.json({ question }, { status: 201 });
}
