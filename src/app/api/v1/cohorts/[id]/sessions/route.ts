import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { sessionSchema } from "@/lib/cohorts/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id: cohortId } = await context.params;
  const cohort = await prisma.cohort.findUnique({ where: { id: cohortId } });
  if (!cohort || cohort.status === "ARCHIVED")
    return NextResponse.json({ error: "cohort_unavailable" }, { status: 404 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_session" }, { status: 400 });

  const session = await prisma.learningSession.create({
    data: {
      cohortId,
      title: parsed.data.title,
      startsAt: new Date(parsed.data.startsAt),
      endsAt: new Date(parsed.data.endsAt),
      meetUrl: parsed.data.meetUrl,
      summaryMd: parsed.data.summaryMd,
      status: parsed.data.status,
    },
  });
  return NextResponse.json({ session }, { status: 201 });
}
