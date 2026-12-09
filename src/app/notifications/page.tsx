import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { NotificationControls, ReminderPreference } from "./notification-controls";
import { DetailDialog } from "@/app/detail-dialog";
import { learnerDate } from "@/lib/learner-date";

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
    <main className="dashboard-shell formal-page notifications-page">
      <Link className="settings-back-link" href="/dashboard">
        ← Dashboard
      </Link>
      <header className="formal-page-header">
        <div>
          <span className="eyebrow">Stay connected</span>
          <h1>Notifications</h1>
          <p>Keep up with class updates, feedback, and important learning reminders.</p>
        </div>
      </header>
      <section className="formal-panel">
        <div className="formal-panel-heading">
          <div>
            <span className="settings-card-kicker">Preferences</span>
            <h2>Learning reminders</h2>
          </div>
          <span className="settings-card-icon" aria-hidden="true">
            ◌
          </span>
        </div>
        <ReminderPreference enabled={preference?.learningRemindersEnabled ?? true} />
      </section>
      <section className="formal-panel">
        <div className="formal-panel-heading">
          <div>
            <span className="settings-card-kicker">Inbox</span>
            <h2>Your updates</h2>
          </div>
          <span className="formal-panel-count">
            {notifications.length > PAGE_SIZE ? `${PAGE_SIZE}+` : notifications.length}
          </span>
        </div>
        {!notifications.length && <p>No notifications on this page.</p>}
        <div className="lms-card-grid">
          {notifications.slice(0, PAGE_SIZE).map((notification) => (
            <article className="lms-list-card" key={notification.id}>
              <DetailDialog
                title={notification.title}
                trigger={
                  <>
                    <span className="lms-status">{notification.readAt ? "Read" : "Unread"}</span>
                    <h2>{notification.title}</h2>
                    <time dateTime={notification.createdAt.toISOString()}>
                      {learnerDate(notification.createdAt, user.timezone)}
                    </time>
                    <span className="detail-card-hint">Read update ↗</span>
                  </>
                }
              >
                <p style={{ whiteSpace: "pre-wrap" }}>{notification.body}</p>
                <time dateTime={notification.createdAt.toISOString()}>
                  {learnerDate(notification.createdAt, user.timezone)} ({user.timezone})
                </time>
                {!notification.readAt && (
                  <NotificationControls id={notification.id} title={notification.title} />
                )}
              </DetailDialog>
            </article>
          ))}
        </div>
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
