import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/assignments/[id]/route";
const db = vi.hoisted(() => ({
  user: vi.fn(),
  assignment: vi.fn(),
  enrollment: vi.fn(),
  count: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: db.user }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    assignment: { findUnique: db.assignment },
    cohortEnrollment: { findUnique: db.enrollment },
    submission: { count: db.count },
  },
}));
const fixture = () => ({
  id: "a",
  title: "Quiz",
  cohortId: "c",
  type: "QUIZ",
  status: "PUBLISHED",
  dueAt: null,
  maxAttempts: 3,
  cohort: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
  quiz: {
    timeLimitSec: null,
    feedbackAt: null,
    questions: [
      { id: "q", prompt: "Question", options: ["A", "B"], correctIndex: 1, explanation: "secret" },
    ],
  },
  coding: null,
});
const get = () => GET(new Request("http://localhost"), { params: Promise.resolve({ id: "a" }) });
beforeEach(() => {
  vi.resetAllMocks();
  db.user.mockResolvedValue({ id: "student", role: "STUDENT" });
  db.assignment.mockResolvedValue(fixture());
  db.enrollment.mockResolvedValue({ status: "ACTIVE" });
  db.count.mockResolvedValue(2);
});
describe("assignment read boundary", () => {
  it("exposes own attempt metadata and withholds quiz keys", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    const data = (await res.json()).assignment;
    expect(data.attemptsUsed).toBe(2);
    expect(data.maxAttempts).toBe(3);
    expect(data.quiz.questions[0]).toEqual({ id: "q", prompt: "Question", options: ["A", "B"] });
    expect(db.count).toHaveBeenCalledWith({
      where: { assignmentId: "a", userId: "student", mode: "FINAL" },
    });
  });
  it.each(["DRAFT", "ARCHIVED"])("blocks %s parent courses", async (status) => {
    const item = fixture();
    item.cohort.course.status = status;
    db.assignment.mockResolvedValue(item);
    expect((await get()).status).toBe(403);
  });
  it("blocks unpublished cohorts", async () => {
    const item = fixture();
    item.cohort.status = "DRAFT";
    db.assignment.mockResolvedValue(item);
    expect((await get()).status).toBe(403);
  });
  it("blocks inactive enrollments", async () => {
    db.enrollment.mockResolvedValue({ status: "PENDING" });
    expect((await get()).status).toBe(403);
  });
  it("allows the Super Admin to preview answers", async () => {
    db.user.mockResolvedValue({ id: "admin", role: "SUPER_ADMIN" });
    expect((await (await get()).json()).assignment.quiz.questions[0].correctIndex).toBe(1);
  });
  it("never exposes hidden coding tests or expected outputs to students", async () => {
    db.assignment.mockResolvedValue({
      ...fixture(),
      type: "CODING",
      quiz: null,
      coding: {
        statementMd: "Solve",
        starterCode: "",
        language: "python",
        testCases: [
          { id: "visible", input: "1", expected: "2", isHidden: false },
          { id: "secret", input: "secret input", expected: "secret output", isHidden: true },
        ],
      },
    });
    const data = (await (await get()).json()).assignment;
    expect(data.coding.testCases).toEqual([{ id: "visible", input: "1" }]);
    expect(JSON.stringify(data)).not.toContain("secret");
  });
  it("requires authentication", async () => {
    db.user.mockResolvedValue(null);
    expect((await get()).status).toBe(401);
    expect(db.assignment).not.toHaveBeenCalled();
  });
});
