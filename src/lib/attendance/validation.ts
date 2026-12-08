import { z } from "zod";

const participantSchema = z
  .object({
    email: z.string().trim().email().max(320).optional(),
    joinedAt: z.string().datetime({ offset: true }),
    leftAt: z.string().datetime({ offset: true }),
  })
  .refine((participant) => new Date(participant.leftAt) > new Date(participant.joinedAt), {
    message: "leftAt must be after joinedAt",
    path: ["leftAt"],
  });

export const reconcileSchema = z.object({
  sessionId: z.string().min(1),
  participants: z.array(participantSchema).max(10000),
  presentThresholdPct: z.number().min(1).max(100).optional(),
  partialThresholdPct: z.number().min(0).max(99).optional(),
});
