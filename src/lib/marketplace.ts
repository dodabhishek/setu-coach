import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const marketplaceCourseInclude = {
  instructor: { select: { id: true, name: true } },
  sections: { orderBy: { sortOrder: "asc" as const }, include: { lessons: { orderBy: { sortOrder: "asc" as const } } } },
  _count: { select: { reviews: true, marketplaceEnrollments: true } },
} satisfies Prisma.CourseInclude;

export function coursePrice(course: { priceCents: number; originalPriceCents: number | null }) {
  return { priceCents: course.priceCents, originalPriceCents: course.originalPriceCents ?? course.priceCents };
}

export function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(cents / 100);
}

export async function getPublishedCourses(search?: string, category?: string) {
  return prisma.course.findMany({
    where: {
      status: "PUBLISHED",
      ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" } }, { description: { contains: search, mode: "insensitive" } }] } : {}),
      ...(category ? { category } : {}),
    },
    include: marketplaceCourseInclude,
    orderBy: [{ featured: "desc" }, { bestseller: "desc" }, { createdAt: "desc" }],
  });
}
