import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Page from "@/app/assignments/page";
const db = vi.hoisted(() => ({ user: vi.fn(), list: vi.fn() }));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: db.user }));
vi.mock("./learner", async (original) => ({
  ...(await original<typeof import("./learner")>()),
  loadLearnerAssessments: db.list,
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
const item = {
  id: "a",
  title: "Python quiz",
  type: "QUIZ",
  dueAt: new Date("2026-01-01"),
  maxAttempts: 2,
  cohort: { id: "c", name: "Winter", course: { title: "Python" } },
  _count: { submissions: 2 },
  submissions: [{ status: "FAILED", score: 50 }],
};
const render = async (filters = {}) =>
  renderToStaticMarkup(await Page({ searchParams: Promise.resolve(filters) }));
beforeEach(() => {
  vi.resetAllMocks();
  db.user.mockResolvedValue({ id: "student", role: "STUDENT", timezone: "Asia/Kolkata" });
  db.list.mockResolvedValue([item]);
});
describe("student assessment list", () => {
  it("renders stored scores, deadlines, attempts and working destinations", async () => {
    const html = await render();
    expect(html).toContain("Python quiz");
    expect(html).toContain("50%");
    expect(html).toContain("Closed");
    expect(html).toContain("2 final attempts");
    expect(html).toContain('href="/assignments/a/history"');
    expect(html).toContain("Asia/Kolkata");
  });
  it.each([{ type: "CODING" }, { cohort: "foreign" }, { state: "To do" }, { q: "Java" }])(
    "filters %j",
    async (filters) => {
      expect(await render(filters)).not.toContain("Python quiz");
      expect(await render(filters)).toContain("No matching assessments");
    },
  );
  it("supports case-insensitive title searches", async () => {
    expect(await render({ q: "PYTHON" })).toContain("Python quiz");
  });
  it("shows an honest empty state", async () => {
    db.list.mockResolvedValue([]);
    const html = await render();
    expect(html).toContain("You’re all caught up.");
    expect(html).not.toContain("Python quiz");
  });
  it("redirects anonymous users", async () => {
    db.user.mockResolvedValue(null);
    await expect(render()).rejects.toThrow("redirect:/login");
    expect(db.list).not.toHaveBeenCalled();
  });
  it("redirects staff to their assessment management page", async () => {
    db.user.mockResolvedValue({ role: "SUPER_ADMIN" });
    await expect(render()).rejects.toThrow("redirect:/admin/assignments");
    expect(db.list).not.toHaveBeenCalled();
  });
  it("produces a single page region under the application shell", async () => {
    expect(await render()).not.toContain("<main");
  });
});
