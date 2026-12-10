import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
const tx = vi.hoisted(() => ({
  authChallenge: { findUnique: vi.fn(), updateMany: vi.fn() },
  user: { update: vi.fn() },
  appSession: { updateMany: vi.fn() },
  auditEvent: { create: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (work: (client: typeof tx) => Promise<unknown>) => work(tx) },
}));
const request = () =>
  new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ token: "a".repeat(43), password: "a-long-new-password" }),
  });
describe("single-use password resets", () => {
  beforeEach(() => vi.resetAllMocks());
  it("revokes existing sessions and all remaining reset links on success", async () => {
    tx.authChallenge.findUnique.mockResolvedValue({
      id: "c1",
      userId: "u1",
      type: "PASSWORD_RESET",
      expiresAt: new Date(Date.now() + 60000),
      consumedAt: null,
      user: { isActive: true },
    });
    tx.authChallenge.updateMany.mockResolvedValue({ count: 1 });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(tx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "u1" },
        data: expect.objectContaining({ passwordHash: expect.stringMatching(/^scrypt\$/) }),
      }),
    );
    expect(tx.user.update.mock.calls[0][0].data).not.toHaveProperty("emailVerifiedAt");
    expect(tx.appSession.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(tx.authChallenge.updateMany).toHaveBeenCalledTimes(2);
  });
  it("rejects expired links without changing the password", async () => {
    tx.authChallenge.findUnique.mockResolvedValue({
      type: "PASSWORD_RESET",
      expiresAt: new Date(0),
      consumedAt: null,
      user: { isActive: true },
    });
    expect((await POST(request())).status).toBe(400);
    expect(tx.user.update).not.toHaveBeenCalled();
  });
  it("does not reset if another request consumed the token", async () => {
    tx.authChallenge.findUnique.mockResolvedValue({
      id: "c1",
      type: "PASSWORD_RESET",
      expiresAt: new Date(Date.now() + 60000),
      consumedAt: null,
      user: { isActive: true },
    });
    tx.authChallenge.updateMany.mockResolvedValue({ count: 0 });
    expect((await POST(request())).status).toBe(400);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.appSession.updateMany).not.toHaveBeenCalled();
  });
});
