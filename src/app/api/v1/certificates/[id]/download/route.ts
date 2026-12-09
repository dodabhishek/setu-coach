import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { renderCertificate } from "@/lib/certificates/render";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const certificate = await prisma.certificate.findFirst({
    where: { id, userId: user.id, status: "ISSUED" },
    include: { cohort: { select: { course: { select: { title: true } } } } },
  });
  if (!certificate) return NextResponse.json({ error: "certificate_unavailable" }, { status: 404 });
  const body = renderCertificate({
    name: user.name,
    course: certificate.cohort.course.title,
    issuedDate: certificate.issuedAt.toISOString().slice(0, 10),
    verificationId: certificate.verificationId,
  });
  return new Response(body, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": 'attachment; filename="setucoach-certificate.svg"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
