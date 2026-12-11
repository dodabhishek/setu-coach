export type NavigationRole = "STUDENT" | "SUPER_ADMIN";
export type NavigationHref =
  | "/dashboard"
  | "/marketplace"
  | "/sessions"
  | "/assignments"
  | "/progress"
  | "/certificates"
  | "/notifications"
  | "/admin"
  | "/admin/cohorts"
  | "/admin/assignments"
  | "/admin/courses"
  | "/admin/students"
  | "/admin/enrollments"
  | "/admin/analytics"
  | "/admin/orders"
  | "/admin/audit-logs"
  | "/admin/question-bank"
  | "/admin/reports"
  | "/admin/announcements"
  | "/settings";

export type NavigationItem = {
  href: NavigationHref;
  label: string;
  description: string;
  icon: string;
};

const learnerItems: NavigationItem[] = [
  {
    href: "/marketplace",
    label: "Browse courses",
    description: "Find your next course",
    icon: "⌕",
  },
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
  { href: "/admin/students", label: "Students", description: "Profiles and learning activity", icon: "◉" },
  { href: "/admin/enrollments", label: "Enrollments", description: "Access and entitlement records", icon: "⇄" },
  { href: "/admin/analytics", label: "Analytics", description: "Real-time academy metrics", icon: "↗" },
  { href: "/admin/orders", label: "Orders & payments", description: "Verified commerce records", icon: "◫" },
  { href: "/admin/audit-logs", label: "Audit logs", description: "Administrative activity history", icon: "≡" },
  { href: "/admin/question-bank", label: "Question bank", description: "Reusable assessment questions", icon: "?" },
  { href: "/admin/reports", label: "Reports", description: "Authorized CSV exports", icon: "⇩" },
  { href: "/admin/announcements", label: "Announcements", description: "Broadcast student updates", icon: "✦" },
];

export function getNavigationItems(role: NavigationRole): NavigationItem[] {
  if (role === "STUDENT") return learnerItems;
  return [
    ...staffItems,
    { href: "/settings", label: "Settings", description: "Account preferences", icon: "⚙" },
  ];
}
