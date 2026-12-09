import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { productMappingSchema } from "@/lib/enrollment/validation";

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = productMappingSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_mapping" }, { status: 400 });
  const cohort = await prisma.cohort.findUnique({
    where: { id: parsed.data.cohortId },
    select: { id: true },
  });
  if (!cohort) return NextResponse.json({ error: "cohort_not_found" }, { status: 404 });
  const mapping = await prisma.enrollmentProductMapping.upsert({
    where: {
      provider_productId: { provider: parsed.data.provider, productId: parsed.data.productId },
    },
    create: parsed.data,
    update: { cohortId: parsed.data.cohortId, isActive: true },
  });
  return NextResponse.json({ mapping }, { status: 201 });
}
