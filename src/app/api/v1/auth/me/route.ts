import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/request";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      timezone: user.timezone,
      emailVerifiedAt: user.emailVerifiedAt,
    },
  });
}
