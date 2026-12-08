import { NextResponse } from "next/server";
import { AttendanceStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/authorize";
import { reconcileParticipants } from "@/lib/attendance/reconcile";
import { reconcileSchema } from "@/lib/attendance/validation";

export async function POST(request: Request) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH, Role.TA]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = reconcileSchema.safeParse(input);
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_attendance_payload" }, { status: 400 });

  const session = await prisma.learningSession.findUnique({ where: { id: parsed.data.sessionId } });
  if (!session) return NextResponse.json({ error: "session_not_found" }, { status: 404 });

  const enrollments = await prisma.cohortEnrollment.findMany({
    where: { cohortId: session.cohortId, status: "ACTIVE" },
    include: { user: true },
  });
  const enrolledEmails = new Set(
    enrollments.map((enrollment) => enrollment.user.email.toLowerCase()),
  );
  const reconciliation = reconcileParticipants(
    parsed.data.participants.map((participant) => ({
      email: participant.email,
      joinedAt: new Date(participant.joinedAt),
      leftAt: new Date(participant.leftAt),
    })),
    session.startsAt,
    session.endsAt,
    parsed.data.presentThresholdPct,
    parsed.data.partialThresholdPct,
  );

  const unmatched = reconciliation.matched.filter(
    (participant) => !enrolledEmails.has(participant.email),
  );
  const matched = reconciliation.matched.filter((participant) =>
    enrolledEmails.has(participant.email),
  );
  const byEmail = new Map(matched.map((participant) => [participant.email, participant]));

  await prisma.$transaction(
    enrollments.map((enrollment) => {
      const attendance = byEmail.get(enrollment.user.email.toLowerCase());
      return prisma.attendanceRecord.upsert({
        where: { sessionId_userId: { sessionId: session.id, userId: enrollment.userId } },
        create: {
          sessionId: session.id,
          userId: enrollment.userId,
          status: attendance?.status ?? AttendanceStatus.ABSENT,
          participationPct: attendance?.participationPct ?? 0,
          source: "google_meet_api",
        },
        update: {
          status: attendance?.status ?? AttendanceStatus.ABSENT,
          participationPct: attendance?.participationPct ?? 0,
          source: "google_meet_api",
          reconciliationVersion: { increment: 1 },
        },
      });
    }),
  );

  return NextResponse.json({
    sessionId: session.id,
    processed: enrollments.length,
    unmatched: [...reconciliation.unmatched, ...unmatched.map((participant) => participant.email)],
  });
}
