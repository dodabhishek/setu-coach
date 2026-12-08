import { z } from "zod";
import { MAX_CODE_LENGTH, SUPPORTED_LANGUAGE } from "./coding";

const testCaseSchema = z.object({
  input: z.string().max(20_000),
  expected: z.string().max(20_000),
  isHidden: z.boolean().default(false),
  sortOrder: z.number().int().nonnegative(),
});

export const codingAuthoringSchema = z.object({
  cohortId: z.string().min(1),
  title: z.string().trim().min(2).max(200),
  statementMd: z.string().trim().min(1).max(50_000),
  starterCode: z.string().max(MAX_CODE_LENGTH),
  language: z.literal(SUPPORTED_LANGUAGE).default(SUPPORTED_LANGUAGE),
  maxAttempts: z.number().int().positive().max(20).nullable().optional(),
  dueAt: z.string().datetime({ offset: true }).optional(),
  testCases: z.array(testCaseSchema).min(1).max(200),
});

export const runCodeSchema = z.object({
  code: z.string().min(1).max(MAX_CODE_LENGTH),
});
