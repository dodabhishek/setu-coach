import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { visibleResults } from "@/lib/execution/public-results";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const submission = await prisma.submission.findFirst({
    where: {
      id,
      userId: user.id,
      assignment: { cohort: { enrollments: { some: { userId: user.id, status: "ACTIVE" } } } },
    },
    select: {
      status: true,
      mode: true,
      score: true,
      assignmentId: true,
      results: {
        select: { testCaseId: true, passed: true, actual: true, error: true, completedAt: true },
      },
    },
  });
  if (!submission) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const tests = await prisma.testCase.findMany({
    where: { problemId: submission.assignmentId, isHidden: false },
    select: { id: true },
  });
  return NextResponse.json(
    {
      status: submission.status,
      mode: submission.mode,
      score: submission.score === null ? null : Number(submission.score),
      results: visibleResults(submission.results, new Set(tests.map((test) => test.id))),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
