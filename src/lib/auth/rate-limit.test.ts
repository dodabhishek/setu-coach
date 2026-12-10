import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearLoginFailures,
  isLoginBlocked,
  LOGIN_FAILURE_LIMIT,
  recordLoginFailure,
} from "./rate-limit";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
  update: vi.fn(),
  deleteMany: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    authRateLimit: {
      findUnique: mocks.findUnique,
      upsert: mocks.upsert,
      update: mocks.update,
      deleteMany: mocks.deleteMany,
    },
    $transaction: async (work: (client: { authRateLimit: typeof mocks }) => Promise<unknown>) =>
      work({ authRateLimit: mocks }),
  },
}));

describe("login rate limiting", () => {
  beforeEach(() => vi.resetAllMocks());

  it("blocks an email while its failure window is active", async () => {
    mocks.findUnique.mockResolvedValue({ blockedUntil: new Date(Date.now() + 1000) });
    await expect(isLoginBlocked("Learner@Example.com")).resolves.toBe(true);
  });

  it("starts a window for the first failed attempt", async () => {
    mocks.findUnique.mockResolvedValue(null);
    await recordLoginFailure("learner@example.com");
    expect(mocks.upsert).toHaveBeenCalledWith({
      where: { keyHash: expect.any(String) },
      create: { keyHash: expect.any(String), windowStartedAt: expect.any(Date), failures: 1 },
      update: { windowStartedAt: expect.any(Date), failures: 1, blockedUntil: null },
    });
  });

  it("sets a block once the failure limit is reached", async () => {
    mocks.findUnique.mockResolvedValue({
      windowStartedAt: new Date(),
      failures: LOGIN_FAILURE_LIMIT - 1,
      blockedUntil: null,
    });
    await recordLoginFailure("learner@example.com");
    expect(mocks.update).toHaveBeenCalledWith({
      where: { keyHash: expect.any(String) },
      data: { failures: LOGIN_FAILURE_LIMIT, blockedUntil: expect.any(Date) },
    });
  });

  it("clears failures after successful authentication", async () => {
    await clearLoginFailures("learner@example.com");
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { keyHash: expect.any(String) } });
  });
});
