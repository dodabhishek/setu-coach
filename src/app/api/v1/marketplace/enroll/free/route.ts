import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body?.courseId) return NextResponse.json({ error: "course_required" }, { status: 400 });
  const course = await prisma.course.findFirst({ where: { id: body.courseId, status: "PUBLISHED", priceCents: 0 } });
  if (!course) return NextResponse.json({ error: "free_course_unavailable" }, { status: 404 });
  const enrollment = await prisma.marketplaceEnrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    create: { userId: user.id, courseId: course.id, type: "FREE" },
    update: { status: "ACTIVE" },
  });
  return NextResponse.json({ enrollment });
}
