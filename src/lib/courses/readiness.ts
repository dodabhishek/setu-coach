import { prisma } from "@/lib/prisma";

export type CourseReadiness = {
  title: boolean;
  description: boolean;
  category: boolean;
  level: boolean;
  learningOutcomes: boolean;
  sections: boolean;
  lessons: boolean;
  ready: boolean;
};

export async function getCourseReadiness(courseId: string): Promise<CourseReadiness | null> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      title: true,
      description: true,
      category: true,
      level: true,
      learningOutcomes: true,
      sections: { select: { _count: { select: { lessons: true } } } },
    },
  });
  if (!course) return null;
  const readiness = {
    title: course.title.trim().length >= 2,
    description: Boolean(course.description?.trim()),
    category: Boolean(course.category?.trim()),
    level: Boolean(course.level?.trim()),
    learningOutcomes: Array.isArray(course.learningOutcomes) && course.learningOutcomes.length > 0,
    sections: course.sections.length > 0,
    lessons: course.sections.some((section) => section._count.lessons > 0),
  };
  return { ...readiness, ready: Object.values(readiness).every(Boolean) };
}
