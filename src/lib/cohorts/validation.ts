import { z } from "zod";

const isoDate = z.string().datetime({ offset: true });

export const courseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(80),
  description: z.string().trim().max(5000).optional(),
  category: z.string().trim().max(120).optional(),
  level: z.string().trim().max(60).optional(),
  targetAudience: z.string().trim().max(2000).optional(),
  prerequisites: z.string().trim().max(2000).optional(),
  durationMinutes: z.number().int().min(0).max(100000).optional(),
  priceCents: z.number().int().min(0).max(100000000).optional(),
  originalPriceCents: z.number().int().min(0).max(100000000).nullable().optional(),
  learningOutcomes: z.array(z.string().trim().min(1).max(300)).max(30).optional(),
  thumbnailUrl: z.string().url().max(2000).nullable().optional(),
  featured: z.boolean().optional(),
  bestseller: z.boolean().optional(),
});

export const cohortSchema = z
  .object({
    courseId: z.string().min(1),
    name: z.string().trim().min(2).max(160),
    startDate: isoDate,
    endDate: isoDate,
    capacity: z.number().int().positive().max(10000).nullable().optional(),
  })
  .refine((data) => new Date(data.endDate) > new Date(data.startDate), {
    message: "endDate must be after startDate",
    path: ["endDate"],
  });

export const sessionSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    startsAt: isoDate,
    endsAt: isoDate,
    meetUrl: z.string().url().optional(),
    summaryMd: z.string().max(50000).optional(),
    status: z.enum(["DRAFT", "SCHEDULED"]).default("DRAFT"),
  })
  .refine((data) => new Date(data.endsAt) > new Date(data.startsAt), {
    message: "endsAt must be after startsAt",
    path: ["endsAt"],
  });
