import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth/request";
import { getNavigationItems, type NavigationRole } from "@/lib/navigation";

export default async function AppShell({ children }: { children: ReactNode }) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    // Keep public pages renderable when the database is unavailable.
    return children;
  }
  if (!user) return children;

  const items = getNavigationItems(user.role as NavigationRole);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="app-sidebar" aria-label="Primary navigation">
        <Link className="brand" href={user.role === "STUDENT" ? "/dashboard" : "/admin"}>
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>
            <strong>SetuCoach</strong>
            <small>{user.role === "STUDENT" ? "Learning workspace" : "Operations workspace"}</small>
          </span>
        </Link>
        <nav className="sidebar-nav">
          <span className="nav-kicker">Workspace</span>
          {items.map((item) => (
            <Link className="nav-item" href={item.href} key={item.href}>
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="profile-chip">
            <span className="avatar" aria-hidden="true">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{user.name}</strong>
              <small>{user.role.replace("_", " ")}</small>
            </span>
          </div>
          <Link className="sidebar-settings" href="/settings">
            Account settings <span aria-hidden="true">→</span>
          </Link>
        </div>
      </aside>
      <div className="app-content">
        <header className="mobile-header">
          <Link className="brand" href={user.role === "STUDENT" ? "/dashboard" : "/admin"}>
            <span className="brand-mark" aria-hidden="true">
              S
            </span>
            <strong>SetuCoach</strong>
          </Link>
          <Link className="mobile-profile" href="/settings" aria-label="Open account settings">
            <span className="avatar" aria-hidden="true">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
          </Link>
        </header>
        <main id="main-content">{children}</main>
      </div>
    </div>
  );
}
