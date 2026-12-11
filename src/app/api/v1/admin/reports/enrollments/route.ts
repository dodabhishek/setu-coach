import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

function csv(value: unknown) { const text = value == null ? "" : String(value); return `"${text.replaceAll('"', '""')}"`; }
export async function GET() {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const enrollments = await prisma.marketplaceEnrollment.findMany({ orderBy: { enrolledAt: "asc" }, select: { type: true, status: true, enrolledAt: true, completedAt: true, user: { select: { name: true, email: true } }, course: { select: { title: true, slug: true } } } });
  const rows = enrollments.map((enrollment) => [enrollment.user.name, enrollment.user.email, enrollment.course.title, enrollment.course.slug, enrollment.type, enrollment.status, enrollment.enrolledAt.toISOString(), enrollment.completedAt?.toISOString() ?? ""].map(csv).join(","));
  return new Response(["student, email, course, slug, type, status, enrolled_at, completed_at", ...rows].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=enrollments.csv", "Cache-Control": "private, no-store" } });
}
