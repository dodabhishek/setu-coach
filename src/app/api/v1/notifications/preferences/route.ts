import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { notificationPreferenceSchema } from "@/lib/notifications/validation";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const preference = await prisma.notificationPreference.findUnique({ where: { userId: user.id } });
  return NextResponse.json({
    learningRemindersEnabled: preference?.learningRemindersEnabled ?? true,
  });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = notificationPreferenceSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_preferences" }, { status: 400 });

  const preference = await prisma.notificationPreference.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...parsed.data },
    update: parsed.data,
  });
  return NextResponse.json({ preference });
}
