import { z } from "zod";

const passwordSchema = z.string().min(12).max(128);

function withMatchingPasswords<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  return schema.superRefine((value, context) => {
    if (value.password !== value.confirmPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }
  });
}

export const signupSchema = withMatchingPasswords(
  z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(320),
    password: passwordSchema,
    confirmPassword: passwordSchema,
  }),
);

export const changePasswordSchema = withMatchingPasswords(
  z.object({
    currentPassword: z.string().min(1).max(128),
    password: passwordSchema,
    confirmPassword: passwordSchema,
  }),
);

export const loginSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, "Use a valid timezone"),
});
