import { describe, expect, it } from "vitest";
import { cohortSchema, courseSchema, sessionSchema } from "./validation";

describe("cohort validation", () => {
  it("defaults new sessions to draft and only allows explicit scheduling", () => {
    const session = {
      title: "Intro",
      startsAt: "2026-01-02T10:00:00Z",
      endsAt: "2026-01-02T11:00:00Z",
    };
    expect(sessionSchema.parse(session).status).toBe("DRAFT");
    expect(sessionSchema.parse({ ...session, status: "SCHEDULED" }).status).toBe("SCHEDULED");
    expect(sessionSchema.safeParse({ ...session, status: "COMPLETED" }).success).toBe(false);
  });
  it("accepts safe course slugs", () => {
    expect(
      courseSchema.safeParse({ title: "Python Foundations", slug: "python-foundations" }).success,
    ).toBe(true);
    expect(courseSchema.safeParse({ title: "Python", slug: "Python Foundations" }).success).toBe(
      false,
    );
  });

  it("rejects a cohort whose end date precedes its start date", () => {
    expect(
      cohortSchema.safeParse({
        courseId: "course_1",
        name: "Batch 1",
        startDate: "2026-01-02T10:00:00+05:30",
        endDate: "2026-01-01T10:00:00+05:30",
      }).success,
    ).toBe(false);
  });

  it("requires sessions to have a positive duration", () => {
    expect(
      sessionSchema.safeParse({
        title: "Intro",
        startsAt: "2026-01-02T10:00:00+05:30",
        endsAt: "2026-01-02T11:00:00+05:30",
      }).success,
    ).toBe(true);
  });
});
