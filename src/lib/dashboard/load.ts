import { prisma } from "@/lib/prisma";
import { loadLearnerProgress } from "@/lib/progress/load";

export async function loadStudentDashboard(
  userId: string,
  requestedCohortId?: string,
  now = new Date(),
) {
  const enrollments = await prisma.cohortEnrollment.findMany({
    where: {
      userId,
      cohort: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      status: true,
      cohortId: true,
      cohort: {
        select: {
          name: true,
          startDate: true,
          endDate: true,
          course: { select: { title: true, description: true } },
        },
      },
    },
  });
  // Resolve selection only within this learner's published enrollments.
  const selected = requestedCohortId
    ? enrollments.find((item) => item.cohortId === requestedCohortId)
    : (enrollments.find((item) => item.status === "ACTIVE") ?? enrollments[0]);

  if (!selected || selected.status !== "ACTIVE") {
    return { enrollments, selected, nextSession: null, assignments: [], report: null };
  }

  const cohortId = selected.cohortId;
  const [nextSession, assignments, report] = await Promise.all([
    prisma.learningSession.findFirst({
      where: {
        cohortId,
        endsAt: { gt: now },
        OR: [
          { status: "LIVE", startsAt: { lte: now } },
          { status: "SCHEDULED", startsAt: { gte: now } },
        ],
      },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      select: { id: true, title: true, startsAt: true, endsAt: true, status: true },
    }),
    prisma.assignment.findMany({
      where: { cohortId, status: "PUBLISHED" },
      orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { id: "asc" }],
      take: 6,
      select: {
        id: true,
        title: true,
        type: true,
        dueAt: true,
        submissions: {
          where: { userId, mode: "FINAL" },
          orderBy: { submittedAt: "desc" },
          take: 1,
          select: { status: true, score: true },
        },
      },
    }),
    loadLearnerProgress(cohortId, userId),
  ]);
  return { enrollments, selected, nextSession, assignments, report };
}

export const enrollmentLabels = {
  ACTIVE: "Active",
  PENDING: "Awaiting approval",
  WAITLISTED: "Waitlisted",
  COMPLETED: "Completed",
  SUSPENDED: "Access paused",
  WITHDRAWN: "Withdrawn",
} as const;

export function learnerDate(date: Date, timezone: string) {
  // Profiles are validated on write; also tolerate historical invalid timezone values.
  let zone = timezone;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
  } catch {
    zone = "UTC";
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: zone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
