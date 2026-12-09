import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const updated = await prisma.notification.updateMany({
    where: { id, userId: user.id, channel: "IN_APP" },
    data: { readAt: new Date() },
  });
  if (updated.count !== 1)
    return NextResponse.json({ error: "notification_not_found" }, { status: 404 });
  return NextResponse.json({ status: "read" });
}
