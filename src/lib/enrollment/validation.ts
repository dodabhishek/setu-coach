import { z } from "zod";

export const enrollmentPayloadSchema = z.object({
  email: z.string().trim().email().max(320),
  name: z.string().trim().min(2).max(160),
  productId: z.string().trim().min(1).max(200),
  paymentStatus: z.literal("PAID"),
});

export const productMappingSchema = z.object({
  provider: z.string().trim().min(1).max(80),
  productId: z.string().trim().min(1).max(200),
  cohortId: z.string().min(1),
});
