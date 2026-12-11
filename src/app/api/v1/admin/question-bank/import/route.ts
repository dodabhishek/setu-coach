import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

const allowedTypes = new Set(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER", "NUMERICAL"]);
const allowedDifficulty = new Set(["EASY", "MEDIUM", "HARD"]);
function parseCsvLine(line: string) { return line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((cell) => { const value = cell.trim(); return value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1).replaceAll('""', '"') : value; }); }
export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const form = await request.formData(); const file = form.get("file");
  if (!(file instanceof File) || file.size > 5_000_000) return NextResponse.json({ error: "invalid_csv" }, { status: 400 });
  const lines = (await file.text()).split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2 || lines.length > 501) return NextResponse.json({ error: "csv_row_limit" }, { status: 400 });
  const rows = lines.slice(1).map(parseCsvLine);
  const invalid = rows.findIndex((row) => !row[0] || !allowedTypes.has(row[1]) || !row[3] || !allowedDifficulty.has(row[7]) || !Number.isInteger(Number(row[8])) || Number(row[8]) < 1 || (["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE"].includes(row[1]) && row[2].split("|").filter(Boolean).length < 2));
  if (invalid >= 0) return NextResponse.json({ error: "invalid_csv_row", row: invalid + 2 }, { status: 400 });
  try {
    const created = await prisma.$transaction(async (tx) => { let count = 0; for (const row of rows) { const duplicate = await tx.questionBankQuestion.findFirst({ where: { isArchived: false, prompt: { equals: row[0], mode: "insensitive" } }, select: { id: true } }); if (duplicate) continue; await tx.questionBankQuestion.create({ data: { createdById: actor.id, prompt: row[0], type: row[1], options: row[2].split("|").map((item) => item.trim()).filter(Boolean), answer: row[3], explanation: row[4] || undefined, subject: row[5] || undefined, topic: row[6] || undefined, difficulty: row[7], marks: Number(row[8]), tags: row[9] ? row[9].split("|").map((item) => item.trim()).filter(Boolean) : [] } }); count++; } await tx.auditEvent.create({ data: { actorId: actor.id, action: "question_bank.questions.imported", entityType: "question_bank", entityId: actor.id, metadata: { requested: rows.length, created: count } } }); return count; });
    return NextResponse.json({ created });
  } catch (error) { if (error instanceof Prisma.PrismaClientKnownRequestError) return NextResponse.json({ error: "question_import_conflict" }, { status: 409 }); return NextResponse.json({ error: "question_import_unavailable" }, { status: 503 }); }
}
