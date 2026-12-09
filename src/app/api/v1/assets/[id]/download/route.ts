import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { assetDownload } from "@/lib/storage/assets";
import { learnerSessionStatuses } from "@/lib/cohorts/session-access";
import { publishedSessionCohort } from "@/lib/cohorts/learner-session";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const asset = await prisma.resource.findFirst({
    where: {
      id,
      status: "READY",
      ...(user.role === "STUDENT"
        ? {
            session: {
              status: { in: learnerSessionStatuses },
              cohort: {
                ...publishedSessionCohort,
                enrollments: { some: { userId: user.id, status: "ACTIVE" } },
              },
            },
          }
        : {}),
    },
  });
  if (!asset) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const response = NextResponse.redirect(await assetDownload(asset.storageKey, asset.mimeType));
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch {
    return NextResponse.json({ error: "download_unavailable" }, { status: 503 });
  }
}
