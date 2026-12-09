import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { completionConfigSchema } from "@/lib/certificates/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id: cohortId } = await context.params;
  if (!(await prisma.cohort.findUnique({ where: { id: cohortId }, select: { id: true } })))
    return NextResponse.json({ error: "cohort_not_found" }, { status: 404 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = completionConfigSchema.safeParse(input);
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_completion_config" }, { status: 400 });

  const config = await prisma.completionConfig.upsert({
    where: { cohortId },
    create: {
      cohortId,
      attendanceMinPct: parsed.data.attendancePct,
      watchMinPct: parsed.data.watchPct,
      quizMinPct: parsed.data.quizPct,
      codingMinPct: parsed.data.codingPct,
    },
    update: {
      attendanceMinPct: parsed.data.attendancePct,
      watchMinPct: parsed.data.watchPct,
      quizMinPct: parsed.data.quizPct,
      codingMinPct: parsed.data.codingPct,
    },
  });
  return NextResponse.json({ config });
}
