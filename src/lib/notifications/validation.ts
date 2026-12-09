import { z } from "zod";

export const notificationPreferenceSchema = z.object({
  learningRemindersEnabled: z.boolean(),
});
