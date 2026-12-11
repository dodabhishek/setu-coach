import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import styles from "../catalog.module.css";
import AnnouncementForm from "./announcement-form";

export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  const recent = await prisma.auditEvent.findMany({ where: { action: "announcement.broadcast" }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, entityId: true, metadata: true, createdAt: true } });
  return <div className={`dashboard-shell ${styles.page}`}><header className={styles.header}><Link href="/admin">← Super Admin dashboard</Link><span className="eyebrow">Communication</span><h1>Announcements</h1><p>Broadcast an in-app update to active students using the existing notification inbox.</p></header><AnnouncementForm /><section className={styles.detailPanel}><span className="card-label">Publication history</span><h2>Recent broadcasts</h2>{recent.length ? recent.map((event) => <div className="student-row" key={event.id}><div><strong>{typeof event.metadata === "object" && event.metadata && "title" in event.metadata ? String(event.metadata.title) : "Announcement"}</strong><small>{event.createdAt.toLocaleString("en-IN")}</small></div><span>{typeof event.metadata === "object" && event.metadata && "recipients" in event.metadata ? `${String(event.metadata.recipients)} recipients` : "Broadcast"}</span></div>) : <p>No announcements sent yet.</p>}</section></div>;
}
