import { describe, expect, it } from "vitest";
import { getNavigationItems } from "./navigation";

describe("getNavigationItems", () => {
  it("shows learner destinations without staff-only links", () => {
    expect(getNavigationItems("STUDENT").map((item) => item.href)).toEqual([
      "/marketplace",
      "/dashboard",
      "/sessions",
      "/assignments",
      "/progress",
      "/certificates",
      "/notifications",
      "/settings",
    ]);
  });

  it("shows all operations destinations for the Super Admin", () => {
    expect(getNavigationItems("SUPER_ADMIN").map((item) => item.href)).toEqual([
      "/admin",
      "/admin/cohorts",
      "/admin/assignments",
      "/admin/courses",
      "/admin/students",
      "/admin/enrollments",
      "/admin/analytics",
      "/admin/orders",
      "/admin/audit-logs",
      "/admin/question-bank",
      "/admin/reports",
      "/admin/announcements",
      "/settings",
    ]);
  });
});
