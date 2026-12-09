import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";
import { assetSchema, uploadForm } from "@/lib/storage/assets";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await requireRole([Role.SUPER_ADMIN, Role.COACH]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = assetSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "invalid_asset" }, { status: 400 });
  const { id } = await context.params;
  if (
    !(await prisma.learningSession.findFirst({
      where: { id, cohort: { status: { not: "ARCHIVED" } } },
      select: { id: true },
    }))
  )
    return NextResponse.json({ error: "session_unavailable" }, { status: 404 });
  try {
    const key = `quarantine/${randomUUID()}`;
    const upload = await uploadForm(key, parsed.data.mimeType, parsed.data.byteSize);
    const resource = await prisma.resource.create({
      data: {
        sessionId: id,
        name: parsed.data.name,
        storageKey: key,
        mimeType: parsed.data.mimeType,
        byteSize: parsed.data.byteSize,
        durationSec: parsed.data.durationSec,
      },
      select: { id: true },
    });
    return NextResponse.json({ resourceId: resource.id, upload }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "upload_unavailable" }, { status: 503 });
  }
}
