import { NotificationChannel } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function createInAppNotification(input: {
  userId: string;
  eventId: string;
  title: string;
  body: string;
}) {
  return prisma.notification.upsert({
    where: {
      userId_channel_eventId: {
        userId: input.userId,
        channel: NotificationChannel.IN_APP,
        eventId: input.eventId,
      },
    },
    create: { ...input, channel: NotificationChannel.IN_APP },
    update: {},
  });
}
