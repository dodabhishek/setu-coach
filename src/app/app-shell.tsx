import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";
import { getNavigationItems, type NavigationRole } from "@/lib/navigation";
import AppShellClient from "./app-shell-client";

export default async function AppShell({ children }: { children: ReactNode }) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    // Keep public pages renderable when the database is unavailable.
    return children;
  }
  if (!user) return children;

  const [items, unreadCount] = await Promise.all([
    Promise.resolve(getNavigationItems(user.role as NavigationRole)),
    prisma.notification.count({ where: { userId: user.id, channel: "IN_APP", readAt: null } }),
  ]);

  return (
    <AppShellClient
      items={items}
      unreadCount={unreadCount}
      user={{ name: user.name, role: user.role as NavigationRole }}
    >
      {children}
    </AppShellClient>
  );
}
