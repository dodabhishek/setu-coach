import { z } from "zod";

export const completionConfigSchema = z.object({
  attendancePct: z.number().min(0).max(100),
  watchPct: z.number().min(0).max(100),
  quizPct: z.number().min(0).max(100),
  codingPct: z.number().min(0).max(100),
});

export const issueCertificateSchema = z.object({ userId: z.string().min(1) });
export const revokeCertificateSchema = z.object({ reason: z.string().trim().min(3).max(1000) });
