import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { processQueuedSubmission } from "@/lib/execution/worker";

function validWorkerToken(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

export async function POST(request: Request) {
  const configuration = getEnv();
  if (
    !validWorkerToken(
      request.headers.get("x-execution-worker-token"),
      configuration.EXECUTION_WORKER_TOKEN,
    )
  ) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (
    !input ||
    typeof input !== "object" ||
    !("submissionId" in input) ||
    typeof input.submissionId !== "string"
  ) {
    return NextResponse.json({ error: "invalid_submission" }, { status: 400 });
  }

  try {
    const submission = await processQueuedSubmission(input.submissionId);
    return NextResponse.json({
      submissionId: submission.id,
      status: submission.status,
      score: submission.score,
    });
  } catch {
    return NextResponse.json({ error: "execution_unavailable" }, { status: 503 });
  }
}
