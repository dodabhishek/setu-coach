import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CatalogEditor } from "./catalog-editor";
import { CourseManager } from "./courses/course-manager";
import { CohortList } from "./cohorts/cohort-list";
import { EnrollmentRoster } from "./cohorts/[id]/enrollment-roster";
import { filterCatalog } from "@/lib/cohorts/catalog-filter";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

describe("catalog and roster UI permissions", () => {
  it("allows a coach to edit a draft but does not offer publication", () => {
    const html = renderToStaticMarkup(
      createElement(CatalogEditor, {
        kind: "courses",
        id: "c1",
        status: "DRAFT",
        fields: [],
        admin: false,
      }),
    );
    expect(html).toContain("Save details");
    expect(html).not.toContain(">Publish<");
    expect(html).not.toContain(">Archive<");
  });
  it("keeps published content read-only for coaches", () => {
    const html = renderToStaticMarkup(
      createElement(CatalogEditor, {
        kind: "courses",
        id: "c1",
        status: "PUBLISHED",
        fields: [],
        admin: false,
      }),
    );
    expect(html).toContain("managed by a super admin");
    expect(html).not.toContain("Save details");
  });
  it("offers admin publication and archived restoration separately", () => {
    const draft = renderToStaticMarkup(
      createElement(CatalogEditor, {
        kind: "courses",
        id: "c1",
        status: "DRAFT",
        fields: [],
        admin: true,
      }),
    );
    const archived = renderToStaticMarkup(
      createElement(CatalogEditor, {
        kind: "courses",
        id: "c1",
        status: "ARCHIVED",
        fields: [],
        admin: true,
      }),
    );
    expect(draft).toContain(">Publish<");
    expect(archived).toContain("Restore as draft");
    expect(archived).not.toContain("Save details");
    expect(archived).not.toContain(">Publish<");
  });
  it("uses stored course title, cohort count and scoped management link", () => {
    const html = renderToStaticMarkup(
      createElement(CourseManager, {
        canPublish: false,
        courses: [
          {
            id: "course-1",
            title: "Real database course",
            slug: "real-course",
            description: "Course description",
            status: "DRAFT",
            _count: { cohorts: 7 },
          },
        ],
      }),
    );
    expect(html).toContain("Real database course");
    expect(html).toContain("7");
    expect(html).toContain("/admin/cohorts?course=course-1");
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('class="detail-dialog"');
    expect(html).toContain("View course details");
  });
  it("applies the course selection to the displayed cohort catalog", () => {
    const cohorts = ["a", "b"].map((id) => ({
      id,
      courseId: id,
      name: `Cohort ${id}`,
      courseTitle: `Course ${id}`,
      status: "DRAFT",
      dates: "10 Dec",
      occupied: 2,
      capacity: 10,
      learners: 3,
      sessions: 4,
    }));
    const html = renderToStaticMarkup(
      createElement(CohortList, { cohorts, courses: [], initialCourse: "a" }),
    );
    expect(html).toContain("Cohort a");
    expect(html).not.toContain("Cohort b");
    expect(html).toContain("2 of 10 places reserved");
    expect(html).toContain("View cohort details");
    expect(html).toContain('aria-haspopup="dialog"');
  });
  it("hides learner management actions for a TA", () => {
    const html = renderToStaticMarkup(
      createElement(EnrollmentRoster, {
        cohortId: "c1",
        canManage: false,
        enrollments: [
          { id: "e1", status: "PENDING", user: { name: "Learner", email: "learner@example.test" } },
        ],
      }),
    );
    expect(html).toContain("Learner");
    expect(html).not.toContain("Approve access");
    expect(html).not.toContain("Withdraw");
  });
  it("offers only valid enrollment actions for a coach", () => {
    const html = renderToStaticMarkup(
      createElement(EnrollmentRoster, {
        cohortId: "c1",
        canManage: true,
        enrollments: [
          { id: "e1", status: "PENDING", user: { name: "Learner", email: "learner@example.test" } },
        ],
      }),
    );
    expect(html).toContain("Approve access");
    expect(html).toContain("Withdraw");
    expect(html).not.toContain("Suspend access");
  });
  it("combines status and case-insensitive text filtering without changing records", () => {
    const records = [
      { title: "Python Lab", status: "DRAFT" },
      { title: "Python Live", status: "PUBLISHED" },
      { title: "Data", status: "DRAFT" },
    ];
    expect(filterCatalog(records, "  PYTHON ", "DRAFT", (item) => item.title)).toEqual([
      records[0],
    ]);
    expect(records).toHaveLength(3);
    expect(filterCatalog(records, "missing", "ALL", (item) => item.title)).toEqual([]);
  });
});
