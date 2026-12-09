export type NavigationRole = "STUDENT" | "TA" | "COACH" | "SUPER_ADMIN";
export type NavigationHref =
  | "/dashboard"
  | "/sessions"
  | "/progress"
  | "/certificates"
  | "/notifications"
  | "/admin"
  | "/admin/cohorts"
  | "/admin/assignments"
  | "/admin/courses"
  | "/settings";

export type NavigationItem = {
  href: NavigationHref;
  label: string;
  description: string;
  icon: string;
};

const learnerItems: NavigationItem[] = [
  { href: "/dashboard", label: "Overview", description: "Your learning hub", icon: "⌂" },
  { href: "/sessions", label: "Classes", description: "Schedule and recordings", icon: "◷" },
  { href: "/progress", label: "Progress", description: "Scorecard and milestones", icon: "↗" },
  { href: "/certificates", label: "Certificates", description: "Your achievements", icon: "✦" },
  { href: "/notifications", label: "Inbox", description: "Updates and feedback", icon: "◌" },
];

const staffItems: NavigationItem[] = [
  { href: "/admin", label: "Overview", description: "Academy operations", icon: "⌂" },
  { href: "/admin/cohorts", label: "Cohorts", description: "Learners and sessions", icon: "◎" },
  {
    href: "/admin/assignments",
    label: "Assignments",
    description: "Review and feedback",
    icon: "✓",
  },
  { href: "/admin/courses", label: "Courses", description: "Catalog management", icon: "▤" },
];

export function getNavigationItems(role: NavigationRole): NavigationItem[] {
  if (role === "STUDENT") return learnerItems;
  if (role === "TA")
    return [
      ...staffItems.slice(0, 3),
      { href: "/settings", label: "Settings", description: "Account preferences", icon: "⚙" },
    ];
  return [
    ...staffItems,
    { href: "/settings", label: "Settings", description: "Account preferences", icon: "⚙" },
  ];
}
