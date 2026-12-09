import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { POST } from "@/app/api/v1/assignments/[id]/submit/route";
const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  assignment: vi.fn(),
  enrollment: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction } }));
const quiz = () => ({
  id: "a",
  cohortId: "c",
  type: "QUIZ",
  status: "PUBLISHED",
  dueAt: null,
  maxAttempts: 2,
  quiz: {
    feedbackAt: new Date("2099-01-01"),
    questions: [
      { id: "q1", options: ["A", "B"], correctIndex: 1, explanation: "secret one" },
      { id: "q2", options: ["A", "B"], correctIndex: 0, explanation: "secret two" },
    ],
  },
});
const submit = (answers: unknown = { q1: 1, q2: 1 }) =>
  POST(new Request("http://localhost", { method: "POST", body: JSON.stringify({ answers }) }), {
    params: Promise.resolve({ id: "a" }),
  });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "student" });
  mocks.assignment.mockResolvedValue(quiz());
  mocks.enrollment.mockResolvedValue({ status: "ACTIVE" });
  mocks.count.mockResolvedValue(0);
  mocks.create.mockResolvedValue({ id: "s", attemptNo: 1 });
  mocks.transaction.mockImplementation((work) =>
    work({
      assignment: { findFirst: mocks.assignment },
      cohortEnrollment: { findUnique: mocks.enrollment },
      submission: { count: mocks.count, create: mocks.create },
    }),
  );
});
describe("quiz submission boundary", () => {
  it("scores server answers, saves a final attempt atomically, and withholds unreleased explanations", async () => {
    const response = await submit();
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      submissionId: "s",
      attemptNo: 1,
      score: 50,
      correct: 1,
      total: 2,
    });
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        score: 50,
        status: "FAILED",
        mode: "FINAL",
        attemptNo: 1,
        userId: "student",
      }),
    });
    expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable",
    });
    expect(mocks.assignment).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "a",
          status: "PUBLISHED",
          cohort: { status: "PUBLISHED", course: { status: "PUBLISHED" } },
        },
      }),
    );
  });
  it("returns released answer feedback", async () => {
    const assignment = quiz();
    assignment.quiz.feedbackAt = new Date(0);
    mocks.assignment.mockResolvedValue(assignment);
    expect((await (await submit()).json()).feedback[0]).toEqual({
      id: "q1",
      correctIndex: 1,
      explanation: "secret one",
    });
  });
  it.each([
    { q1: 1 },
    { q1: 1, q2: 0, rogue: 0 },
    { q1: 2, q2: 0 },
    { rogue: 0, q2: 0 },
    { q1: -1, q2: 0 },
  ])("rejects invalid answers %j without writing", async (answers) => {
    expect((await submit(answers)).status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each(["PENDING", "WAITLISTED", "SUSPENDED", "COMPLETED"])(
    "blocks %s enrollment",
    async (status) => {
      mocks.enrollment.mockResolvedValue({ status });
      expect((await submit()).status).toBe(403);
      expect(mocks.create).not.toHaveBeenCalled();
    },
  );
  it("blocks expired quizzes", async () => {
    mocks.assignment.mockResolvedValue({ ...quiz(), dueAt: new Date(0) });
    expect((await submit()).status).toBe(409);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("counts only final attempts and enforces the limit", async () => {
    mocks.count.mockResolvedValue(2);
    expect((await submit()).status).toBe(409);
    expect(mocks.count).toHaveBeenCalledWith({
      where: { assignmentId: "a", userId: "student", mode: "FINAL" },
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it.each(["P2002", "P2034"])(
    "reports concurrent conflict %s without a server error",
    async (code) => {
      mocks.transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("conflict", { code, clientVersion: "6" }),
      );
      expect((await submit()).status).toBe(409);
    },
  );
  it("handles database failure", async () => {
    mocks.transaction.mockRejectedValue(new Error("offline"));
    expect((await submit()).status).toBe(503);
  });
  it("requires authentication", async () => {
    mocks.user.mockResolvedValue(null);
    expect((await submit()).status).toBe(401);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("rejects unavailable quizzes", async () => {
    mocks.assignment.mockResolvedValue(null);
    expect((await submit()).status).toBe(404);
  });
});
