import { NextResponse } from "next/server";
import { Role, PublishStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { getCourseReadiness } from "@/lib/courses/readiness";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await context.params;
  const readiness = await getCourseReadiness(id);
  if (!readiness) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!readiness.ready) return NextResponse.json({ error: "course_not_ready", readiness }, { status: 409 });
  const course = await prisma.$transaction(async (tx) => {
    const updated = await tx.course.updateMany({
      where: { id, status: { in: [PublishStatus.DRAFT, PublishStatus.IN_REVIEW] } },
      data: { status: PublishStatus.PUBLISHED },
    });
    if (updated.count !== 1) return 0;
    await tx.auditEvent.create({ data: { actorId: actor.id, action: "course.published", entityType: "course", entityId: id } });
    return updated.count;
  });
  if (course !== 1)
    return NextResponse.json({ error: "course_not_publishable" }, { status: 409 });
  return NextResponse.json({ status: "published" });
}
