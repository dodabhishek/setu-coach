import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { changeSummary, eventCategory, eventLabel, safeCsvCell } from "@/lib/audit/presentation";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim() ?? "";
  const entity = params.get("entity")?.trim() ?? "";
  const category = params.get("category")?.trim() ?? "";
  const range = params.get("range") ?? "";
  const rangeDays = range === "today" ? 1 : range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 90 : 0;
  const from = rangeDays ? new Date(Date.now() - rangeDays * 86400000) : undefined;
  const where = { ...(entity ? { entityType: entity } : {}), ...(from ? { createdAt: { gte: from } } : {}), ...(q ? { OR: [{ action: { contains: q, mode: "insensitive" as const } }, { entityId: { contains: q, mode: "insensitive" as const } }, { actor: { name: { contains: q, mode: "insensitive" as const } } }, { actor: { email: { contains: q, mode: "insensitive" as const } } }] } : {}) };
  const events = await prisma.auditEvent.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 5000, include: { actor: { select: { name: true, email: true } } } });
  const filtered = category ? events.filter((event) => eventCategory(event.action) === category) : events;
  const rows = ["Event ID,Timestamp,Actor,Actor Email,Action,Category,Entity Type,Entity ID,Change Summary", ...filtered.map((event) => [event.id, event.createdAt.toISOString(), event.actor?.name ?? "Unknown actor", event.actor?.email ?? "", eventLabel(event.action), eventCategory(event.action), event.entityType, event.entityId, changeSummary(event.metadata)].map(safeCsvCell).join(","))];
  await prisma.auditEvent.create({ data: { actorId: user.id, action: "audit_log.exported", entityType: "audit_log", entityId: "filtered-export", metadata: { format: "csv", count: filtered.length } } });
  return new NextResponse(rows.join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="setucoach-audit-logs-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
