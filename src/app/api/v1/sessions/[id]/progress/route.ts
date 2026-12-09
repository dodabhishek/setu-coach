import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { applyWatchDelta, publishedSessionCohort } from "@/lib/cohorts/learner-session";

const inputSchema = z.object({ watchedDeltaSec: z.number().int().min(1).max(15) }).strict();
type Context = { params: Promise<{ id: string }> };

async function accessibleSession(id: string, userId: string) {
  return prisma.learningSession.findFirst({
    where: {
      id,
      status: "COMPLETED",
      cohort: { ...publishedSessionCohort, enrollments: { some: { userId, status: "ACTIVE" } } },
      videoAssetId: { not: null },
      videoDurationSec: { gt: 0 },
      resources: { some: { storageKey: { not: "" }, mimeType: "video/mp4", status: "READY" } },
    },
    select: {
      id: true,
      videoDurationSec: true,
      progress: {
        where: { userId },
        select: { watchedSecs: true, durationSec: true, completed: true, updatedAt: true },
      },
    },
  });
}

export async function GET(_request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "STUDENT") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { id } = await context.params;
  const session = await accessibleSession(id, user.id);
  if (!session) return NextResponse.json({ error: "recording_unavailable" }, { status: 404 });
  return NextResponse.json({
    watchedSecs: session.progress[0]?.watchedSecs ?? 0,
    durationSec: session.videoDurationSec,
    completed: session.progress[0]?.completed ?? false,
  });
}

export async function POST(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "STUDENT") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_progress" }, { status: 400 });
  const { id } = await context.params;
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const session = await tx.learningSession.findFirst({
          where: {
            id,
            status: "COMPLETED",
            cohort: {
              ...publishedSessionCohort,
              enrollments: { some: { userId: user.id, status: "ACTIVE" } },
            },
            videoAssetId: { not: null },
            videoDurationSec: { gt: 0 },
            resources: { some: { mimeType: "video/mp4", status: "READY" } },
          },
          select: { videoDurationSec: true },
        });
        if (!session?.videoDurationSec) return null;
        const now = new Date();
        const current = await tx.sessionProgress.findUnique({
          where: { sessionId_userId: { sessionId: id, userId: user.id } },
        });
        const next = applyWatchDelta(
          current,
          parsed.data.watchedDeltaSec,
          session.videoDurationSec,
          now,
        );
        if (!next.accepted) return { rateLimited: true };
        const { accepted: _accepted, ...progress } = next;
        return tx.sessionProgress.upsert({
          where: { sessionId_userId: { sessionId: id, userId: user.id } },
          create: { sessionId: id, userId: user.id, ...progress },
          update: progress,
          select: { watchedSecs: true, durationSec: true, completed: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (!result) return NextResponse.json({ error: "recording_unavailable" }, { status: 404 });
    if ("rateLimited" in result)
      return NextResponse.json({ error: "progress_rate_limit" }, { status: 429 });
    return NextResponse.json(result);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(error.code)
    )
      return NextResponse.json({ error: "progress_conflict" }, { status: 409 });
    return NextResponse.json({ error: "progress_unavailable" }, { status: 503 });
  }
}
