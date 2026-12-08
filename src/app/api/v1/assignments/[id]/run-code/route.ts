import { NextResponse } from "next/server";
import { SubmissionMode, SubmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { runCodeSchema } from "@/lib/assessments/coding-validation";
import { buildExecutionRequest } from "@/lib/assessments/coding";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id: assignmentId } = await context.params;
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      coding: {
        include: { testCases: { where: { isHidden: false }, orderBy: { sortOrder: "asc" } } },
      },
    },
  });
  if (
    !assignment ||
    assignment.type !== "CODING" ||
    assignment.status !== "PUBLISHED" ||
    !assignment.coding
  ) {
    return NextResponse.json({ error: "coding_assignment_unavailable" }, { status: 404 });
  }

  const enrollment = await prisma.cohortEnrollment.findUnique({
    where: { cohortId_userId: { cohortId: assignment.cohortId, userId: user.id } },
  });
  if (enrollment?.status !== "ACTIVE")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = runCodeSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_code" }, { status: 400 });

  const previousRuns = await prisma.submission.count({
    where: { assignmentId, userId: user.id, mode: SubmissionMode.RUN_CODE },
  });
  const executionRequest = buildExecutionRequest(
    parsed.data.code,
    assignment.coding.testCases.map((testCase) => ({
      input: testCase.input,
      expected: testCase.expected,
    })),
  );
  const submission = await prisma.submission.create({
    data: {
      assignmentId,
      userId: user.id,
      attemptNo: previousRuns + 1,
      mode: SubmissionMode.RUN_CODE,
      code: executionRequest.sourceCode,
      status: SubmissionStatus.QUEUED,
    },
  });

  return NextResponse.json(
    {
      submissionId: submission.id,
      status: submission.status,
      mode: submission.mode,
      visibleTestCount: assignment.coding.testCases.length,
    },
    { status: 202 },
  );
}
