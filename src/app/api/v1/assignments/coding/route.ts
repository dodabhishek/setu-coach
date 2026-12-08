import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { codingAuthoringSchema } from "@/lib/assessments/coding-validation";

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = codingAuthoringSchema.safeParse(input);
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_coding_assignment" }, { status: 400 });

  const cohort = await prisma.cohort.findUnique({ where: { id: parsed.data.cohortId } });
  if (!cohort || cohort.status === "ARCHIVED")
    return NextResponse.json({ error: "cohort_unavailable" }, { status: 404 });

  const { testCases, statementMd, starterCode, language, dueAt, ...assignmentData } = parsed.data;
  const assignment = await prisma.assignment.create({
    data: {
      cohortId: assignmentData.cohortId,
      title: assignmentData.title,
      type: "CODING",
      maxAttempts: assignmentData.maxAttempts,
      dueAt: dueAt ? new Date(dueAt) : undefined,
      coding: {
        create: {
          statementMd,
          starterCode,
          language,
          testCases: { create: testCases },
        },
      },
    },
    include: { coding: { include: { testCases: true } } },
  });

  return NextResponse.json({ assignment }, { status: 201 });
}
