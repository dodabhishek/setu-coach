import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

function csv(value: unknown) { const text = value == null ? "" : String(value); return `"${text.replaceAll('"', '""')}"`; }
export async function GET() {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const students = await prisma.user.findMany({ where: { role: "STUDENT" }, orderBy: { createdAt: "asc" }, select: { name: true, email: true, isActive: true, createdAt: true, _count: { select: { marketplaceEnrollments: true, enrollments: true, orders: true, certificates: true } } } });
  const rows = students.map((student) => [student.name, student.email, student.isActive ? "ACTIVE" : "INACTIVE", student.createdAt.toISOString(), student._count.marketplaceEnrollments, student._count.enrollments, student._count.orders, student._count.certificates].map(csv).join(","));
  return new Response(["name,email,status,created_at,marketplace_enrollments,cohort_enrollments,orders,certificates", ...rows].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=students.csv", "Cache-Control": "private, no-store" } });
}
