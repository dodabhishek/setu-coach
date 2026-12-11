"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { NavigationItem, NavigationRole } from "@/lib/navigation";
import LogoutButton from "./logout-button";

type Props = {
  children: ReactNode;
  items: NavigationItem[];
  unreadCount: number;
  user: { name: string; role: NavigationRole };
};

type NavGroup = {
  id: string;
  label: string;
  items: NavigationItem[];
  children?: NavigationItem[];
  parentLabel?: string;
};

function getGroups(items: NavigationItem[], role: NavigationRole): NavGroup[] {
  const select = (...hrefs: string[]) => items.filter((item) => hrefs.includes(item.href));
  if (role === "STUDENT") {
    return [
      { id: "learning", label: "Learn", items: select("/marketplace", "/dashboard", "/sessions", "/assignments") },
      { id: "achievements", label: "Achievements", items: select("/progress", "/certificates") },
      { id: "account", label: "Stay connected", items: select("/notifications", "/settings") },
    ];
  }
  return [
    { id: "teaching", label: "Teach", items: select("/admin") },
    {
      id: "academy",
      label: "Learning management",
      items: select("/admin/cohorts", "/admin/courses", "/admin/assignments", "/admin/students", "/admin/enrollments", "/admin/analytics", "/admin/orders", "/admin/audit-logs", "/admin/question-bank", "/admin/reports", "/admin/announcements"),
    },
    { id: "account", label: "Account", items: select("/settings") },
  ];
}

export default function AppShellClient({ children, items, unreadCount, user }: Props) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Public marketing and authentication pages own their complete layout. The
  // workspace chrome must not be mounted around them when a user is already
  // signed in, otherwise both navigation systems appear at once.
  const isShelllessRoute = [
    "/",
    "/login",
    "/onboarding",
    "/reset-password",
    "/verify-email",
  ].includes(pathname);

  if (isShelllessRoute) return children;

  return (
    <div className={`app-shell restored-shell${sidebarOpen ? " sidebar-open" : ""}`}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <ApplicationSidebar
        items={items}
        unreadCount={unreadCount}
        user={user}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="app-content">
        <header className="mobile-header">
          <button
            className="mobile-menu-toggle"
            type="button"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <Link className="brand" href={user.role === "STUDENT" ? "/dashboard" : "/admin"}>
            <Image
              className="brand-image"
              src="/setucoach-mark.png"
              alt=""
              width={46}
              height={32}
            />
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

function ApplicationSidebar({
  items,
  unreadCount,
  user,
  onClose,
}: Omit<Props, "children"> & { onClose: () => void }) {
  const pathname = usePathname();
  const groups = getGroups(items, user.role);
  const activeGroup = groups.find((group) =>
    group.children?.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)),
  )?.id;
  const [openGroup, setOpenGroup] = useState(
    activeGroup ?? (user.role === "STUDENT" ? "learning" : "academy"),
  );
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const isActive = (href: string) =>
    pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !normalizedQuery || item.label.toLowerCase().includes(normalizedQuery),
      ),
      children: group.children?.filter(
        (item) => !normalizedQuery || item.label.toLowerCase().includes(normalizedQuery),
      ),
    }))
    .filter((group) => group.items.length || group.children?.length);

  return (
    <>
      <aside className="app-sidebar" aria-label="Primary navigation">
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <Link
              className="brand"
              href={user.role === "STUDENT" ? "/dashboard" : "/admin"}
              onClick={onClose}
            >
              <Image
                className="brand-image"
                src="/setucoach-mark.png"
                alt=""
                width={46}
                height={32}
              />
              <span>
                <strong>SetuCoach</strong>
                <small>
                  {user.role === "STUDENT" ? "Student learning portal" : "Teaching & academy"}
                </small>
              </span>
            </Link>
            <button
              className="sidebar-close"
              type="button"
              aria-label="Close navigation"
              onClick={onClose}
            >
              ×
            </button>
          </div>
          <label className="sidebar-search">
            <span aria-hidden="true">⌕</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a page…"
              aria-label="Search LMS navigation"
            />
          </label>
        </div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          {visibleGroups.map((group) => {
            const expanded = openGroup === group.id || Boolean(normalizedQuery);
            return (
              <div className="nav-section" key={group.id}>
                <span className="nav-kicker">{group.label}</span>
                {group.items.map((item) => (
                  <SidebarLink
                    key={item.href}
                    item={item}
                    active={isActive(item.href)}
                    badge={item.href === "/notifications" ? unreadCount : 0}
                    onClose={onClose}
                  />
                ))}
                {group.children?.length ? (
                  <>
                    <button
                      className={`nav-parent${expanded ? " expanded" : ""}`}
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenGroup(expanded ? "" : group.id)}
                    >
                      <span className="nav-icon" aria-hidden="true">
                        ▦
                      </span>
                      <span>{group.parentLabel ?? group.label}</span>
                      <span className="nav-chevron" aria-hidden="true">
                        ›
                      </span>
                    </button>
                    {expanded && (
                      <div className="nav-children">
                        {group.children.map((item) => (
                          <SidebarLink
                            key={item.href}
                            item={item}
                            active={isActive(item.href)}
                            indented
                            onClose={onClose}
                          />
                        ))}
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            );
          })}
          {!visibleGroups.length && <p className="sidebar-no-results">No matching pages.</p>}
        </nav>
        <div className="sidebar-bottom">
          <LogoutButton />
          <div className="profile-chip">
            <span className="avatar" aria-hidden="true">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{user.name}</strong>
              <small>{user.role.replace("_", " ")}</small>
            </span>
            <Link className="profile-settings" href="/settings" aria-label="Account settings">
              ···
            </Link>
          </div>
        </div>
      </aside>
      <button
        className="sidebar-scrim"
        type="button"
        aria-label="Close navigation"
        onClick={onClose}
      />
    </>
  );
}

function SidebarLink({
  item,
  active,
  badge = 0,
  indented = false,
  onClose,
}: {
  item: NavigationItem;
  active: boolean;
  badge?: number;
  indented?: boolean;
  onClose: () => void;
}) {
  return (
    <Link
      className={`nav-item${active ? " active" : ""}${indented ? " nav-child" : ""}`}
      href={item.href as never}
      aria-current={active ? "page" : undefined}
      onClick={onClose}
    >
      {!indented && (
        <span className="nav-icon" aria-hidden="true">
          {item.icon}
        </span>
      )}
      <span>
        <strong>{item.label}</strong>
        {!indented && <small>{item.description}</small>}
      </span>
      {badge > 0 && (
        <span className="nav-badge" aria-label={`${badge} unread`}>
          {badge}
        </span>
      )}
    </Link>
  );
}
