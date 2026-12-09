import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { queuePasswordSetup, recoveryOrigin } from "@/lib/auth/queue-setup";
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
    const base = recoveryOrigin();
    await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
          select: { id: true, isActive: true },
        });
        if (user?.isActive)
          await queuePasswordSetup(tx, user.id, parsed.data.email.toLowerCase(), base);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034"))
      return NextResponse.json({ error: "recovery_unavailable" }, { status: 503 });
  }
  return NextResponse.json({ status: "accepted" }, { status: 202 });
}
