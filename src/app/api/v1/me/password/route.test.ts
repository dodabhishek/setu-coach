import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "./route";

const tx = vi.hoisted(() => ({
  user: { update: vi.fn() },
  appSession: { updateMany: vi.fn() },
  auditEvent: { create: vi.fn() },
}));
const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  verifyPassword: vi.fn(),
}));

vi.mock("@/lib/auth/request", () => ({ getCurrentUser: mocks.user }));
vi.mock("@/lib/auth/password", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/password")>("@/lib/auth/password");
  return { ...actual, verifyPassword: mocks.verifyPassword };
});
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (work: (client: typeof tx) => Promise<unknown>) => work(tx) },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: vi.fn() }) }));

const request = (body: unknown) =>
  new Request("http://localhost", {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });

describe("change password", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.user.mockResolvedValue({ id: "u1", passwordHash: "stored-hash" });
    mocks.verifyPassword.mockReturnValue(true);
  });

  it("verifies the current password, revokes sessions, and clears the cookie", async () => {
    const response = await PATCH(
      request({
        currentPassword: "current password",
        password: "correct horse battery staple",
        confirmPassword: "correct horse battery staple",
      }),
    );
    expect(response.status).toBe(200);
    expect(mocks.verifyPassword).toHaveBeenCalledWith("current password", "stored-hash");
    expect(tx.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "u1" }, data: { passwordHash: expect.any(String) } }),
    );
    expect(tx.appSession.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(response.headers.get("set-cookie")).toContain("Expires=Thu, 01 Jan 1970");
  });

  it("rejects an incorrect current password without changing anything", async () => {
    mocks.verifyPassword.mockReturnValue(false);
    const response = await PATCH(
      request({
        currentPassword: "wrong password",
        password: "correct horse battery staple",
        confirmPassword: "correct horse battery staple",
      }),
    );
    expect(response.status).toBe(403);
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});
