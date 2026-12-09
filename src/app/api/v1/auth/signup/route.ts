import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { authOrigin, queueEmailVerification } from "@/lib/auth/verification";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(128),
});

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_signup" }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  try {
    const base = authOrigin();
    await prisma.$transaction(
      async (tx) => {
        const existing = await tx.user.findUnique({ where: { email } });
        if (existing) throw new Error("email_taken");
        const user = await tx.user.create({
          data: { name: parsed.data.name, email, passwordHash: hashPassword(parsed.data.password) },
        });
        await queueEmailVerification(tx, user.id, user.email, user.name, base);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ status: "verification_sent" }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "email_taken")
      return NextResponse.json({ error: "email_taken" }, { status: 409 });
    return NextResponse.json({ error: "signup_unavailable" }, { status: 503 });
  }
}
