import { prisma } from "@/lib/prisma";

// Apply the same publication boundary to list, detail and submission queries.
export const publishedLearning = {
  status: "PUBLISHED" as const,
  cohort: { status: "PUBLISHED" as const, course: { status: "PUBLISHED" as const } },
};

export function assessmentState(
  dueAt: Date | null,
  maxAttempts: number | null,
  attempts: number,
  now = new Date(),
) {
  if (dueAt && dueAt <= now) return "Closed";
  if (maxAttempts !== null && attempts >= maxAttempts) return "Attempts used";
  return attempts > 0 ? "Submitted" : "To do";
}

export async function loadLearnerAssessments(userId: string) {
  return prisma.assignment.findMany({
    where: {
      ...publishedLearning,
      cohort: { ...publishedLearning.cohort, enrollments: { some: { userId, status: "ACTIVE" } } },
    },
    orderBy: [{ dueAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      type: true,
      dueAt: true,
      maxAttempts: true,
      cohort: { select: { id: true, name: true, course: { select: { title: true } } } },
      _count: { select: { submissions: { where: { userId, mode: "FINAL" } } } },
      submissions: {
        where: { userId, mode: "FINAL" },
        orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
        take: 1,
        select: { status: true, score: true },
      },
    },
  });
}
