import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { hashSessionToken } from "@/lib/auth/session";
const tx = vi.hoisted(() => ({
  authChallenge: { findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  appSession: { updateMany: vi.fn(), create: vi.fn() },
  auditEvent: { create: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (work: (client: typeof tx) => Promise<unknown>) => work(tx) },
}));
const token = "a".repeat(43);
const request = (code: string) =>
  new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ challengeToken: token, code }),
  });
describe("email code verification", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tx.authChallenge.findUnique.mockResolvedValue({
      id: "c1",
      userId: "u1",
      type: "LOGIN_MFA",
      consumedAt: null,
      attempts: 0,
      expiresAt: new Date(Date.now() + 60000),
      user: { isActive: true },
      codeHash: hashSessionToken(`${token}:123456`),
    });
    tx.authChallenge.updateMany.mockResolvedValue({ count: 1 });
  });
  it("counts a wrong code without issuing a session", async () => {
    expect((await POST(request("000000"))).status).toBe(401);
    expect(tx.authChallenge.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { attempts: { increment: 1 } } }),
    );
    expect(tx.appSession.create).not.toHaveBeenCalled();
  });
  it("does not issue a session when the attempt claim is exhausted or already used", async () => {
    tx.authChallenge.updateMany.mockResolvedValue({ count: 0 });
    expect((await POST(request("123456"))).status).toBe(401);
    expect(tx.appSession.create).not.toHaveBeenCalled();
  });
  it("consumes the challenge and marks successful sessions as MFA verified", async () => {
    const response = await POST(request("123456"));
    expect(response.status).toBe(200);
    expect(tx.authChallenge.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { consumedAt: expect.any(Date) },
    });
    expect(tx.appSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ mfaVerifiedAt: expect.any(Date) }),
      }),
    );
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  });
});
