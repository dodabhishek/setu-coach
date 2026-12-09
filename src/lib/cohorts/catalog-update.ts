import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { cohortSchema, courseSchema } from "./validation";

const lifecycle = z.object({ status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) }).strict();
export async function updateCatalog(request: Request, id: string, kind: "course" | "cohort") {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const current =
    kind === "course"
      ? await prisma.course.findUnique({ where: { id } })
      : await prisma.cohort.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const status = lifecycle.safeParse(input);
  if ((status.success || current.status === "PUBLISHED") && actor.role !== Role.SUPER_ADMIN)
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const details =
    kind === "course"
      ? courseSchema.safeParse(input)
      : cohortSchema.safeParse({
          ...(typeof input === "object" && input ? input : {}),
          courseId: "courseId" in current ? current.courseId : "",
        });
  if (!status.success && !details.success)
    return NextResponse.json({ error: "invalid_details" }, { status: 400 });
  if (status.success) {
    const allowed =
      current.status === "ARCHIVED"
        ? ["DRAFT"]
        : current.status === "PUBLISHED"
          ? ["ARCHIVED"]
          : ["PUBLISHED", "ARCHIVED"];
    if (!allowed.includes(status.data.status))
      return NextResponse.json({ error: "invalid_transition" }, { status: 409 });
  } else if (current.status === "ARCHIVED")
    return NextResponse.json({ error: "archived" }, { status: 409 });
  try {
    await prisma.$transaction(
      async (tx) => {
        if (kind === "cohort" && status.success && status.data.status === "PUBLISHED") {
          const parent = await tx.course.findUnique({
            where: { id: "courseId" in current ? current.courseId : "" },
          });
          if (!parent || parent.status !== "PUBLISHED") throw new Error("course_not_published");
        }
        if (kind === "cohort" && !status.success) {
          const parsed = cohortSchema.parse({
            ...(input as object),
            courseId: "courseId" in current ? current.courseId : "",
          });
          const occupied = await tx.cohortEnrollment.count({
            where: { cohortId: id, status: { in: ["ACTIVE", "PENDING"] } },
          });
          if (
            parsed.capacity !== null &&
            parsed.capacity !== undefined &&
            parsed.capacity < occupied
          )
            throw new Error("capacity_below_enrollment");
          const result = await tx.cohort.updateMany({
            where: { id, status: current.status },
            data: {
              name: parsed.name,
              startDate: new Date(parsed.startDate),
              endDate: new Date(parsed.endDate),
              capacity: parsed.capacity,
            },
          });
          if (result.count !== 1) throw new Error("conflict");
        } else if (kind === "course") {
          const result = await tx.course.updateMany({
            where: { id, status: current.status },
            data: status.success ? { status: status.data.status } : courseSchema.parse(input),
          });
          if (result.count !== 1) throw new Error("conflict");
        } else {
          const result = await tx.cohort.updateMany({
            where: { id, status: current.status },
            data: { status: status.data!.status },
          });
          if (result.count !== 1) throw new Error("conflict");
        }
        await tx.auditEvent.create({
          data: {
            actorId: actor.id,
            action: `${kind}.updated`,
            entityType: kind,
            entityId: id,
            metadata: {
              previousStatus: current.status,
              status: status.success ? status.data.status : current.status,
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ status: "updated" });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(error.code)
    )
      return NextResponse.json({ error: "catalog_conflict" }, { status: 409 });
    const reason = error instanceof Error ? error.message : "";
    return NextResponse.json(
      {
        error: ["capacity_below_enrollment", "conflict", "course_not_published"].includes(reason)
          ? reason
          : "update_failed",
      },
      {
        status: ["capacity_below_enrollment", "conflict", "course_not_published"].includes(reason)
          ? 409
          : 503,
      },
    );
  }
}
