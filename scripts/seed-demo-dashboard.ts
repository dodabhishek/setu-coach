import { prisma } from "../src/lib/prisma";

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new Error("Demo seed is restricted to a local, non-production database.");
  }
  const user = await prisma.user.findUnique({ where: { email: "test.student@setucoach.local" } });
  if (!user || user.role !== "STUDENT" || !user.isActive)
    throw new Error("Create the local test student before seeding.");
  const titles = [
    "Python Foundations",
    "Data Analytics Sprint",
    "Frontend Engineering",
    "Product Thinking Lab",
    "Career Launchpad",
  ];
  const statuses = ["ACTIVE", "ACTIVE", "ACTIVE", "PENDING", "WAITLISTED"] as const;
  const now = new Date();
  const day = 86_400_000;

  await prisma.$transaction(async (tx) => {
    for (const [index, title] of titles.entries()) {
      const id = `demo-dashboard-${index + 1}`;
      await tx.course.upsert({
        where: { id },
        update: {},
        create: {
          id,
          title,
          slug: `${id}-course`,
          description: "Development demo course",
          status: "PUBLISHED",
        },
      });
      await tx.cohort.upsert({
        where: { id },
        update: {},
        create: {
          id,
          courseId: id,
          name: `${title} · Demo cohort`,
          status: "PUBLISHED",
          startDate: new Date(now.getTime() - 7 * day),
          endDate: new Date(now.getTime() + 49 * day),
          capacity: 30,
        },
      });
      await tx.cohortEnrollment.upsert({
        where: { cohortId_userId: { cohortId: id, userId: user.id } },
        update: {},
        create: {
          cohortId: id,
          userId: user.id,
          status: statuses[index],
          source: "development_seed",
        },
      });
      const completedSession = `${id}-completed`;
      await tx.learningSession.upsert({
        where: { id: completedSession },
        update: {},
        create: {
          id: completedSession,
          cohortId: id,
          title: `${title}: getting started`,
          startsAt: new Date(now.getTime() - 2 * day),
          endsAt: new Date(now.getTime() - 2 * day + 3_600_000),
          status: "COMPLETED",
          videoDurationSec: 3600,
        },
      });
      await tx.learningSession.upsert({
        where: { id: `${id}-next` },
        update: {},
        create: {
          id: `${id}-next`,
          cohortId: id,
          title: `${title}: live workshop`,
          startsAt: new Date(now.getTime() + (index + 1) * day),
          endsAt: new Date(now.getTime() + (index + 1) * day + 3_600_000),
          status: "SCHEDULED",
        },
      });
      // Real stored metrics for active demo enrollments, not runtime UI fixtures.
      if (statuses[index] === "ACTIVE") {
        await tx.attendanceRecord.upsert({
          where: { sessionId_userId: { sessionId: completedSession, userId: user.id } },
          update: {},
          create: {
            sessionId: completedSession,
            userId: user.id,
            status: "PRESENT",
            participationPct: 100,
            source: "development_seed",
          },
        });
        await tx.sessionProgress.upsert({
          where: { sessionId_userId: { sessionId: completedSession, userId: user.id } },
          update: {},
          create: {
            sessionId: completedSession,
            userId: user.id,
            watchedSecs: 3600,
            durationSec: 3600,
            completed: true,
          },
        });
      }
      await tx.assignment.upsert({
        where: { id: `${id}-quiz` },
        update: {},
        create: {
          id: `${id}-quiz`,
          cohortId: id,
          title: `${title}: knowledge check`,
          type: "QUIZ",
          status: "PUBLISHED",
          dueAt: new Date(now.getTime() + 7 * day),
          quiz: {
            create: {
              questions: {
                create: {
                  prompt: "Which practice helps build a consistent learning habit?",
                  options: [
                    "Regular focused practice",
                    "Avoiding feedback",
                    "Skipping all classes",
                  ],
                  correctIndex: 0,
                  sortOrder: 0,
                },
              },
            },
          },
        },
      });
    }
  });
  console.log(
    "Seeded five demo cohorts: three active, one pending, one waitlisted. Existing demo data was preserved.",
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Demo seed failed");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
