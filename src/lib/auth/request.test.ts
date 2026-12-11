import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "./request";
import { prisma } from "@/lib/prisma";
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "session-token" }) }),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { appSession: { findUnique: vi.fn() } } }));
describe("MFA session enforcement", () => {
  beforeEach(() => vi.resetAllMocks());
  it("rejects staff sessions without MFA proof", async () => {
    vi.mocked(prisma.appSession.findUnique).mockResolvedValue({
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      mfaVerifiedAt: null,
      user: { isActive: true, role: "SUPER_ADMIN", mfaEnabled: false },
    } as never);
    expect(await getCurrentUser()).toBeNull();
  });
  it("accepts verified active staff sessions", async () => {
    const user = { id: "admin", isActive: true, role: "SUPER_ADMIN", mfaEnabled: false };
    vi.mocked(prisma.appSession.findUnique).mockResolvedValue({
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      mfaVerifiedAt: new Date(),
      user,
    } as never);
    expect(await getCurrentUser()).toEqual(user);
  });
});
