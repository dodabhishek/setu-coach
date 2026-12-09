import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ verificationId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { verificationId } = await context.params;
  const certificate = await prisma.certificate.findUnique({
    where: { verificationId },
    include: {
      user: { select: { name: true } },
      cohort: { include: { course: { select: { title: true } } } },
    },
  });
  if (!certificate) return NextResponse.json({ valid: false }, { status: 404 });
  return NextResponse.json({
    valid: certificate.status === "ISSUED",
    status: certificate.status,
    learnerName: certificate.user.name,
    courseTitle: certificate.cohort.course.title,
    cohortId: certificate.cohortId,
    issuedAt: certificate.issuedAt,
  });
}
