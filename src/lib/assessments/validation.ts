import { z } from "zod";

const questionSchema = z
  .object({
    prompt: z.string().trim().min(1).max(5000),
    options: z.array(z.string().trim().min(1).max(1000)).min(2).max(6),
    correctIndex: z.number().int().nonnegative(),
    explanation: z.string().trim().max(5000).optional(),
    sortOrder: z.number().int().nonnegative(),
  })
  .superRefine((question, context) => {
    if (question.correctIndex >= question.options.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["correctIndex"],
        message: "Invalid correct option",
      });
    }
  });

export const quizAuthoringSchema = z.object({
  cohortId: z.string().min(1),
  title: z.string().trim().min(2).max(200),
  maxAttempts: z.number().int().positive().max(20).nullable().optional(),
  dueAt: z.string().datetime({ offset: true }).optional(),
  timeLimitSec: z.number().int().positive().max(86_400).nullable().optional(),
  feedbackAt: z.string().datetime({ offset: true }).optional(),
  questions: z.array(questionSchema).min(1).max(200),
});

export const quizSubmissionSchema = z.object({
  answers: z.record(z.string().min(1), z.number().int().nonnegative()),
});
