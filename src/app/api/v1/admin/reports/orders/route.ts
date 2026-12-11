import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth/authorize";
import { prisma } from "@/lib/prisma";

function csv(value: unknown) { const text = value == null ? "" : String(value); return `"${text.replaceAll('"', '""')}"`; }
export async function GET() {
  const actor = await requireRole([Role.SUPER_ADMIN]);
  if (!actor) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const orders = await prisma.order.findMany({ orderBy: { createdAt: "asc" }, select: { providerOrderId: true, status: true, currency: true, subtotalCents: true, discountCents: true, totalCents: true, provider: true, createdAt: true, paidAt: true, user: { select: { name: true, email: true } }, items: { select: { title: true } } } });
  const rows = orders.map((order) => [order.providerOrderId ?? "", order.user.name, order.user.email, order.status, order.currency, order.subtotalCents, order.discountCents, order.totalCents, order.provider, order.createdAt.toISOString(), order.paidAt?.toISOString() ?? "", order.items.map((item) => item.title).join(" | ")].map(csv).join(","));
  return new Response(["provider_order_id,customer,email,status,currency,subtotal_cents,discount_cents,total_cents,provider,created_at,paid_at,items", ...rows].join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=orders.csv", "Cache-Control": "private, no-store" } });
}
