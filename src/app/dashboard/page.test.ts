import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DashboardPage from "./page";

const mocks = vi.hoisted(() => ({ user: vi.fn(), dashboard: vi.fn() }));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/dashboard/load", async (original) => ({
  ...(await original<typeof import("@/lib/dashboard/load")>()),
  loadStudentDashboard: mocks.dashboard,
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
  notFound: () => {
    throw new Error("not-found");
  },
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({
    id: "student-a",
    role: "STUDENT",
    name: "Test Learner",
    timezone: "Asia/Kolkata",
  });
  mocks.dashboard.mockResolvedValue({
    enrollments: [],
    selected: undefined,
    report: null,
    nextSession: null,
    assignments: [],
  });
});

const render = async (cohort?: string | string[]) =>
  renderToStaticMarkup(await DashboardPage({ searchParams: Promise.resolve({ cohort }) }));

describe("student dashboard rendering", () => {
  it("redirects anonymous visitors without loading data", async () => {
    mocks.user.mockResolvedValue(null);
    await expect(render()).rejects.toThrow("redirect:/login");
    expect(mocks.dashboard).not.toHaveBeenCalled();
  });
  it("sends staff to the teaching dashboard", async () => {
    mocks.user.mockResolvedValue({ role: "SUPER_ADMIN" });
    await expect(render()).rejects.toThrow("redirect:/admin");
    expect(mocks.dashboard).not.toHaveBeenCalled();
  });
  it("shows an honest empty state with no invented cohort cards", async () => {
    const html = await render();
    expect(html).toContain("don’t have any published cohort enrollments");
    expect(html).not.toContain("Python Foundations");
    expect(html).not.toContain("72%");
  });
  it("returns not found for a cohort outside the learner's enrollments", async () => {
    await expect(render("someone-elses-cohort")).rejects.toThrow("not-found");
    expect(mocks.dashboard).toHaveBeenCalledWith("student-a", "someone-elses-cohort");
  });
  it("rejects ambiguous duplicate cohort parameters", async () => {
    await expect(render(["one", "two"])).rejects.toThrow("not-found");
    expect(mocks.dashboard).not.toHaveBeenCalled();
  });
  it("renders pending enrollment without class, assessment or progress content", async () => {
    const selected = {
      id: "pending",
      cohortId: "pending-cohort",
      status: "PENDING",
      cohort: {
        name: "Pending cohort",
        startDate: new Date("2026-12-09T12:00Z"),
        course: { title: "Pending course" },
      },
    };
    // Even if upstream data is incorrectly supplied, the page must keep inactive content locked.
    mocks.dashboard.mockResolvedValue({
      enrollments: [selected],
      selected,
      nextSession: { title: "Secret class" },
      assignments: [{ title: "Secret quiz" }],
      report: null,
    });
    const html = await render("pending-cohort");
    expect(html).toContain("Awaiting approval");
    expect(html).not.toContain("Secret class");
    expect(html).not.toContain("Secret quiz");
    expect(html).not.toContain("Your learning scorecard");
  });

  it("anchors active cohort cards to the selected cohort workspace", async () => {
    const active = {
      id: "active",
      cohortId: "active-cohort",
      status: "ACTIVE",
      cohort: {
        name: "Active cohort",
        startDate: new Date("2026-12-09T12:00Z"),
        course: { title: "Active course" },
      },
    };
    mocks.dashboard.mockResolvedValue({
      enrollments: [active],
      selected: active,
      report: null,
      nextSession: null,
      assignments: [],
    });
    const html = await render("active-cohort");
    expect(html).toContain('href="/dashboard?cohort=active-cohort#selected-cohort"');
    expect(html).toContain('id="selected-cohort"');
  });
});
