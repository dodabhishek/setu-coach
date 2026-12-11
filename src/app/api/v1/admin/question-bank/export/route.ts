import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

function csv(value: unknown) { const text = value == null ? "" : typeof value === "string" ? value : JSON.stringify(value); return `"${text.replaceAll('"', '""')}"`; }
export async function GET() {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const questions = await prisma.questionBankQuestion.findMany({ where: { isArchived: false }, orderBy: { updatedAt: "asc" }, select: { prompt: true, type: true, options: true, answer: true, explanation: true, subject: true, topic: true, difficulty: true, marks: true, tags: true } });
  const rows = questions.map((question) => [question.prompt, question.type, Array.isArray(question.options) ? question.options.join("|") : "", question.answer, question.explanation, question.subject, question.topic, question.difficulty, question.marks, Array.isArray(question.tags) ? question.tags.join("|") : ""].map(csv).join(","));
  return new Response(["prompt,type,options,answer,explanation,subject,topic,difficulty,marks,tags", ...rows].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=question-bank.csv", "Cache-Control": "private, no-store" } });
}
