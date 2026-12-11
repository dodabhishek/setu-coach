import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";
const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  read: vi.fn(),
  txRead: vi.fn(),
  progress: vi.fn(),
  upsert: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/prisma", () => ({
  prisma: { learningSession: { findFirst: mocks.read }, $transaction: mocks.transaction },
}));
const context = { params: Promise.resolve({ id: "s" }) };
const request = (watchedDeltaSec: unknown) =>
  new Request("http://localhost", { method: "POST", body: JSON.stringify({ watchedDeltaSec }) });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "student", role: "STUDENT" });
  mocks.read.mockResolvedValue({ videoDurationSec: 20, progress: [] });
  mocks.txRead.mockResolvedValue({ videoDurationSec: 20 });
  mocks.progress.mockResolvedValue(null);
  mocks.upsert.mockResolvedValue({ watchedSecs: 10, durationSec: 20, completed: false });
  mocks.transaction.mockImplementation((fn) =>
    fn({
      learningSession: { findFirst: mocks.txRead },
      sessionProgress: { findUnique: mocks.progress, upsert: mocks.upsert },
    }),
  );
});
describe("recording progress API", () => {
  it("reads owned progress and requires published parents and active enrollment", async () => {
    expect(await (await GET(new Request("http://localhost"), context)).json()).toEqual({
      watchedSecs: 0,
      durationSec: 20,
      completed: false,
    });
    expect(mocks.read.mock.calls[0][0].where.cohort).toEqual({
      status: "PUBLISHED",
      course: { status: "PUBLISHED" },
      enrollments: { some: { userId: "student", status: "ACTIVE" } },
    });
  });
  it("writes bounded progress under a serializable transaction", async () => {
    expect((await POST(request(15), context)).status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: {
          sessionId: "s",
          userId: "student",
          watchedSecs: 10,
          durationSec: 20,
          completed: false,
        },
      }),
    );
    expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable",
    });
  });
  it("rejects unauthenticated and staff requests", async () => {
    mocks.user.mockResolvedValue(null);
    expect((await POST(request(8), context)).status).toBe(401);
    mocks.user.mockResolvedValue({ role: "SUPER_ADMIN" });
    expect((await GET(new Request("http://localhost"), context)).status).toBe(403);
  });
  it.each([0, 16, 2.5, "8"])("rejects invalid delta %s", async (value) => {
    expect((await POST(request(value), context)).status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it("rejects missing or unpublished recordings", async () => {
    mocks.txRead.mockResolvedValue(null);
    expect((await POST(request(8), context)).status).toBe(404);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("rate limits rapid repeats without changing the row", async () => {
    mocks.progress.mockResolvedValue({ watchedSecs: 8, updatedAt: new Date(Date.now() + 1000) });
    expect((await POST(request(8), context)).status).toBe(429);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
