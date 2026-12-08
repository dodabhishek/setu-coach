import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/request";
import { profileSchema } from "@/lib/auth/validation";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_profile" }, { status: 400 });

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name, timezone: parsed.data.timezone },
  });

  return NextResponse.json({
    user: { id: updated.id, name: updated.name, timezone: updated.timezone },
  });
}
