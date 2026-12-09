import { describe, expect, it } from "vitest";
import { getNavigationItems } from "./navigation";

describe("getNavigationItems", () => {
  it("shows learner destinations without staff-only links", () => {
    expect(getNavigationItems("STUDENT").map((item) => item.href)).toEqual([
      "/dashboard",
      "/sessions",
      "/assignments",
      "/progress",
      "/certificates",
      "/notifications",
      "/settings",
    ]);
  });

  it("shows operations destinations for staff", () => {
    expect(getNavigationItems("COACH").map((item) => item.href)).toEqual([
      "/admin",
      "/admin/cohorts",
      "/admin/assignments",
      "/admin/courses",
      "/settings",
    ]);
  });

  it("keeps TA navigation scoped to the areas it can access", () => {
    expect(getNavigationItems("TA").map((item) => item.href)).toEqual([
      "/admin",
      "/admin/cohorts",
      "/admin/assignments",
      "/settings",
    ]);
  });
});
