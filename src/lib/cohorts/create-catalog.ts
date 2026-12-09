import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { cohortSchema, courseSchema } from "./validation";

export async function createCatalog(request: Request, kind: "course" | "cohort") {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = kind === "course" ? courseSchema.safeParse(input) : cohortSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: `invalid_${kind}` }, { status: 400 });
  try {
    const record = await prisma.$transaction(
      async (tx) => {
        let created;
        if (kind === "course") {
          created = await tx.course.create({ data: courseSchema.parse(input) });
        } else {
          const data = cohortSchema.parse(input);
          const course = await tx.course.findUnique({ where: { id: data.courseId } });
          if (!course || course.status === "ARCHIVED") throw new Error("course_unavailable");
          created = await tx.cohort.create({
            data: { ...data, startDate: new Date(data.startDate), endDate: new Date(data.endDate) },
          });
        }
        await tx.auditEvent.create({
          data: {
            actorId: actor.id,
            action: `${kind}.created`,
            entityType: kind,
            entityId: created.id,
            metadata: { status: "DRAFT" },
          },
        });
        return created;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ [kind]: record }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "course_unavailable")
      return NextResponse.json({ error: "course_unavailable" }, { status: 404 });
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002")
        return NextResponse.json(
          { error: kind === "course" ? "course_slug_exists" : "cohort_conflict" },
          { status: 409 },
        );
      if (error.code === "P2034")
        return NextResponse.json({ error: "catalog_conflict" }, { status: 409 });
      if (error.code === "P2003")
        return NextResponse.json({ error: "course_unavailable" }, { status: 404 });
    }
    return NextResponse.json({ error: "creation_unavailable" }, { status: 503 });
  }
}
