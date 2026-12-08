import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  ENROLLMENT_WEBHOOK_SECRET: z.string().min(16),
  VIDEO_SIGNING_SECRET: z.string().min(16),
  EXECUTION_API_URL: z.string().url().optional(),
  EXECUTION_API_KEY: z.string().min(16).optional(),
  EXECUTION_WORKER_TOKEN: z.string().min(16).optional(),
});

export function getEnv() {
  return envSchema.parse({
    DATABASE_URL: process.env.DATABASE_URL,
    APP_URL: process.env.APP_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    ENROLLMENT_WEBHOOK_SECRET: process.env.ENROLLMENT_WEBHOOK_SECRET,
    VIDEO_SIGNING_SECRET: process.env.VIDEO_SIGNING_SECRET,
    EXECUTION_API_URL: process.env.EXECUTION_API_URL,
    EXECUTION_API_KEY: process.env.EXECUTION_API_KEY,
    EXECUTION_WORKER_TOKEN: process.env.EXECUTION_WORKER_TOKEN,
  });
}
