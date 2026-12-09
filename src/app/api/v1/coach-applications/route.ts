import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sealText } from "@/lib/security/sealed-text";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(320),
  experience: z.string().trim().min(20).max(2000),
});

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_application" }, { status: 400 });
  try {
    const email = parsed.data.email.toLowerCase();
    await prisma.$transaction(async (tx) => {
      const existing = await tx.coachApplication.findFirst({
        where: { email, status: "PENDING" },
        select: { id: true },
      });
      if (existing) return;
      const application = await tx.coachApplication.create({
        data: { ...parsed.data, email },
      });
      await tx.emailJob.create({
        data: {
          eventId: `coach-application:${application.id}`,
          recipient: email,
          subject: "We received your SetuCoach coach application",
          text: sealText(
            `Hi ${parsed.data.name},\n\nThanks for applying to coach with SetuCoach. Your application is now with our team for review. We will contact you with the next steps.`,
          ),
        },
      });
    });
    return NextResponse.json({ status: "received" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "application_unavailable" }, { status: 503 });
  }
}
