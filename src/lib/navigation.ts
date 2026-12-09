export type NavigationRole = "STUDENT" | "TA" | "COACH" | "SUPER_ADMIN";
export type NavigationHref =
  | "/dashboard"
  | "/sessions"
  | "/assignments"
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
  { href: "/dashboard", label: "My learning", description: "Cohorts and upcoming work", icon: "▤" },
  { href: "/sessions", label: "Live classes", description: "Schedule and recordings", icon: "◷" },
  {
    href: "/assignments",
    label: "Assessments",
    description: "Practice, attempts and feedback",
    icon: "✓",
  },
  {
    href: "/progress",
    label: "Learning progress",
    description: "Scorecard and milestones",
    icon: "↗",
  },
  { href: "/certificates", label: "Certificates", description: "Your achievements", icon: "✦" },
  {
    href: "/notifications",
    label: "Notifications",
    description: "Class updates and feedback",
    icon: "◌",
  },
  {
    href: "/settings",
    label: "Account settings",
    description: "Profile and preferences",
    icon: "⚙",
  },
];

const staffItems: NavigationItem[] = [
  {
    href: "/admin",
    label: "Teaching dashboard",
    description: "Your academy at a glance",
    icon: "⌂",
  },
  { href: "/admin/cohorts", label: "Cohorts", description: "Learners and sessions", icon: "◎" },
  {
    href: "/admin/assignments",
    label: "Assessments",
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
