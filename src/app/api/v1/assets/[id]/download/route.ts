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
  const lessonAsset = asset
    ? null
    : await prisma.courseLessonResource.findFirst({
        where: { id, status: "READY" },
        include: { lesson: { include: { section: { include: { course: true } } } } },
      });
  if (!asset && (!lessonAsset || lessonAsset.lesson.section.course.status !== "PUBLISHED"))
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (lessonAsset && user.role === "STUDENT" && !lessonAsset.lesson.isPreview) {
    const enrollment = await prisma.marketplaceEnrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: lessonAsset.lesson.section.course.id } },
      select: { status: true },
    });
    if (enrollment?.status !== "ACTIVE") return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  try {
    const selected = asset ?? lessonAsset!;
    const response = NextResponse.redirect(await assetDownload(selected.storageKey, selected.mimeType));
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch {
    return NextResponse.json({ error: "download_unavailable" }, { status: 503 });
  }
}
