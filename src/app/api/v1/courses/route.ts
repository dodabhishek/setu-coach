import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { courseSchema } from "@/lib/cohorts/validation";
import { Role } from "@prisma/client";

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = courseSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_course" }, { status: 400 });

  const existing = await prisma.course.findUnique({ where: { slug: parsed.data.slug } });
  if (existing) return NextResponse.json({ error: "course_slug_exists" }, { status: 409 });

  const course = await prisma.course.create({ data: parsed.data });
  return NextResponse.json({ course }, { status: 201 });
}
