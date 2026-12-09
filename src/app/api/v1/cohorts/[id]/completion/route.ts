import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { loadLearnerProgress } from "@/lib/progress/load";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id: cohortId } = await context.params;
  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId, userId: user.id } },
  });
  if (user.role === "STUDENT" && enrollment?.status !== "ACTIVE")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const report = await loadLearnerProgress(cohortId, user.id);
  if (!report) return NextResponse.json({ error: "cohort_not_found" }, { status: 404 });
  return NextResponse.json({
    cohortId,
    userId: user.id,
    metrics: report.metrics,
    thresholds: report.thresholds,
    eligible: report.eligible,
    checks: report.checks,
  });
}
