import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { requireRole } from "@/lib/auth/authorize";
const tx = vi.hoisted(() => ({ cohort: { findFirst: vi.fn() }, user: { upsert: vi.fn() } }));
vi.mock("@/lib/auth/authorize", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (work: (client: typeof tx) => Promise<unknown>) => work(tx) },
}));
const request = () =>
  new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ name: "New Learner", email: "learner@example.com" }),
  });
describe("manual invitations", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.unstubAllEnvs());
  it("requires a coach or administrator", async () => {
    vi.mocked(requireRole).mockResolvedValue(null);
    expect((await POST(request(), { params: Promise.resolve({ id: "c1" }) })).status).toBe(403);
    expect(tx.user.upsert).not.toHaveBeenCalled();
  });
  it("does not create accounts for unavailable or archived cohorts", async () => {
    vi.stubEnv("APP_URL", "https://setu.example");
    vi.stubEnv("AUTH_SECRET", "a-valid-test-secret-at-least-32-characters");
    vi.mocked(requireRole).mockResolvedValue({ id: "coach" } as never);
    tx.cohort.findFirst.mockResolvedValue(null);
    expect((await POST(request(), { params: Promise.resolve({ id: "c1" }) })).status).toBe(404);
    expect(tx.cohort.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "c1", status: { not: "ARCHIVED" } } }),
    );
    expect(tx.user.upsert).not.toHaveBeenCalled();
  });
});
