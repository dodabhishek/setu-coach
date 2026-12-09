import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authOrigin, queueEmailVerification } from "@/lib/auth/verification";
import { z } from "zod";

const schema = z.object({ email: z.string().trim().email().max(320) });

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });
    if (user && !user.emailVerifiedAt) {
      const sent = await prisma.$transaction((tx) =>
        queueEmailVerification(tx, user.id, user.email, user.name, authOrigin()),
      );
      if (!sent) return NextResponse.json({ error: "too_many_requests" }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ error: "verification_unavailable" }, { status: 503 });
  }
  return NextResponse.json({ status: "accepted" }, { status: 202 });
}
