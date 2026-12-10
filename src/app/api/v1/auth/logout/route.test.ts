import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { hashSessionToken } from "@/lib/auth/session";

const mocks = vi.hoisted(() => ({ get: vi.fn(), revoke: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.get }) }));
vi.mock("@/lib/prisma", () => ({ prisma: { appSession: { updateMany: mocks.revoke } } }));

describe("logout session revocation", () => {
  beforeEach(() => vi.resetAllMocks());

  it("revokes only the current token and expires the browser cookie", async () => {
    mocks.get.mockReturnValue({ value: "current-session" });
    mocks.revoke.mockResolvedValue({ count: 1 });
    const response = await POST();
    expect(response.status).toBe(200);
    expect(mocks.revoke).toHaveBeenCalledWith({
      where: { tokenHash: hashSessionToken("current-session"), revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(response.headers.get("set-cookie")).toContain("Expires=Thu, 01 Jan 1970");
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("set-cookie")).toContain("SameSite=lax");
  });

  it("is idempotent without an authenticated cookie", async () => {
    mocks.get.mockReturnValue(undefined);
    expect((await POST()).status).toBe(200);
    expect(mocks.revoke).not.toHaveBeenCalled();
  });
});
