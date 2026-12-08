import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { cohortSchema } from "@/lib/cohorts/validation";

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = cohortSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_cohort" }, { status: 400 });

  const course = await prisma.course.findUnique({ where: { id: parsed.data.courseId } });
  if (!course || course.status === "ARCHIVED")
    return NextResponse.json({ error: "course_unavailable" }, { status: 404 });

  const cohort = await prisma.cohort.create({
    data: {
      ...parsed.data,
      startDate: new Date(parsed.data.startDate),
      endDate: new Date(parsed.data.endDate),
    },
  });
  return NextResponse.json({ cohort }, { status: 201 });
}
