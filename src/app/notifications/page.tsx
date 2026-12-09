import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { NotificationControls, ReminderPreference } from "./notification-controls";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { page: rawPage } = await searchParams;
  const parsedPage = Number(rawPage ?? 1);
  const page =
    Number.isInteger(parsedPage) && parsedPage > 0 && parsedPage <= 10000 ? parsedPage : 1;
  const [notifications, preference] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id, channel: "IN_APP" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    }),
    prisma.notificationPreference.findUnique({ where: { userId: user.id } }),
  ]);
  return (
    <main className="dashboard-shell">
      <Link href="/dashboard">← Dashboard</Link>
      <section className="dashboard-section">
        <h1>Notifications</h1>
        <ReminderPreference enabled={preference?.learningRemindersEnabled ?? true} />
        {!notifications.length && <p>No notifications on this page.</p>}
        {notifications.slice(0, PAGE_SIZE).map((notification) => (
          <article className="assignment-row" key={notification.id}>
            <div>
              <span className="tag">{notification.readAt ? "Read" : "Unread"}</span>
              <h2>{notification.title}</h2>
              <p style={{ whiteSpace: "pre-wrap" }}>{notification.body}</p>
              <time dateTime={notification.createdAt.toISOString()}>
                {notification.createdAt.toISOString()} (UTC)
              </time>
            </div>
            {!notification.readAt && (
              <NotificationControls id={notification.id} title={notification.title} />
            )}
          </article>
        ))}
        <nav aria-label="Notification pages" className="dashboard-actions">
          {page > 1 && <Link href={`/notifications?page=${page - 1}`}>Previous</Link>}
          {notifications.length > PAGE_SIZE && (
            <Link href={`/notifications?page=${page + 1}`}>Next</Link>
          )}
        </nav>
      </section>
    </main>
  );
}
