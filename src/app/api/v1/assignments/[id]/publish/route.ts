import { NextResponse } from "next/server";
import { PublishStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await context.params;
  const assignment = await prisma.assignment.updateMany({
    where: { id, status: { in: [PublishStatus.DRAFT, PublishStatus.IN_REVIEW] } },
    data: { status: PublishStatus.PUBLISHED },
  });

  if (assignment.count !== 1)
    return NextResponse.json({ error: "assignment_not_publishable" }, { status: 409 });

  return NextResponse.json({ status: "published" });
}
