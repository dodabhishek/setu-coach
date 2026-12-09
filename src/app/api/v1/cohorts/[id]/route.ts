import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { updateCatalog } from "@/lib/cohorts/catalog-update";

type RouteContext = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: RouteContext) {
  return updateCatalog(request, (await context.params).id, "cohort");
}

export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const cohort = await prisma.cohort.findUnique({
    where: { id },
    include: { course: true, sessions: { orderBy: { startsAt: "asc" } } },
  });
  if (!cohort) return NextResponse.json({ error: "cohort_not_found" }, { status: 404 });

  const staffRoles: Role[] = [Role.SUPER_ADMIN, Role.COACH, Role.TA];
  const staff = staffRoles.includes(user.role);
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId: id, userId: user.id } },
  });
  if (!staff && enrollment?.status !== "ACTIVE")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });

  return NextResponse.json({ cohort });
}
