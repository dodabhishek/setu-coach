import { z } from "zod";

export const scorecardConfigSchema = z
  .object({
    attendanceWeight: z.number().int().min(0).max(100),
    watchWeight: z.number().int().min(0).max(100),
    quizWeight: z.number().int().min(0).max(100),
    codingWeight: z.number().int().min(0).max(100),
  })
  .refine(
    (config) =>
      config.attendanceWeight + config.watchWeight + config.quizWeight + config.codingWeight ===
      100,
    {
      message: "Weights must total 100",
    },
  );
