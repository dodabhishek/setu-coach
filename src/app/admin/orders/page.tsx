import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { formatPrice } from "@/lib/marketplace";
import { prisma } from "@/lib/prisma";
import styles from "../catalog.module.css";

export const dynamic = "force-dynamic";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const params = await searchParams;
  const status = params.status?.trim().toUpperCase();
  const where = status && ["PAID", "PENDING", "FAILED", "REFUNDED"].includes(status) ? { status } : {};
  const [orders, paidCount, pendingCount, failedCount, revenue] = await Promise.all([
    prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true, email: true } }, items: { select: { title: true, priceCents: true } } } }),
    prisma.order.count({ where: { status: "PAID" } }),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.order.count({ where: { status: "FAILED" } }),
    prisma.order.aggregate({ where: { status: "PAID" }, _sum: { totalCents: true } }),
  ]);
  return <div className={`dashboard-shell ${styles.page}`}><header className={styles.header}><Link href="/admin">← Super Admin dashboard</Link><span className="eyebrow">Commerce</span><h1>Orders & payments</h1><p>Verified order records only. Payment state is read from the existing checkout and webhook workflows.</p></header><section className="ops-stats"><div className="stat-card"><span>Paid orders</span><strong>{paidCount}</strong></div><div className="stat-card"><span>Pending</span><strong>{pendingCount}</strong></div><div className="stat-card"><span>Failed</span><strong>{failedCount}</strong></div><div className="stat-card"><span>Gross verified revenue</span><strong>{formatPrice(revenue._sum.totalCents ?? 0)}</strong></div></section><form className="student-toolbar" method="get"><select name="status" defaultValue={status ?? "ALL"} aria-label="Filter orders by status"><option value="ALL">All statuses</option><option value="PAID">Paid</option><option value="PENDING">Pending</option><option value="FAILED">Failed</option><option value="REFUNDED">Refunded</option></select><button className="button" type="submit">Filter orders</button></form><section className="student-table-wrap"><table className="student-table"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Status</th><th>Total</th><th>Created</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><strong>{order.providerOrderId ?? order.id}</strong><small>{order.provider} · {order.currency}</small></td><td><strong>{order.user.name}</strong><small>{order.user.email}</small></td><td>{order.items.map((item) => item.title).join(", ")}</td><td><span className={`status-pill ${order.status === "PAID" ? "active" : "inactive"}`}>{order.status}</span></td><td>{formatPrice(order.totalCents)}</td><td>{order.createdAt.toLocaleDateString("en-IN")}</td></tr>)}</tbody></table>{!orders.length && <div className={styles.empty}><h3>No orders found</h3><p>Orders will appear here after checkout creates a record.</p></div>}</section></div>;
}
