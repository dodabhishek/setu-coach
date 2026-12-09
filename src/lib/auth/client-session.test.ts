import { describe, expect, it, vi } from "vitest";
import { authenticatedDestination, endSession } from "./client-session";

describe("authenticated navigation", () => {
  it.each([
    ["STUDENT", "/dashboard"],
    ["TA", "/admin"],
    ["COACH", "/admin"],
    ["SUPER_ADMIN", "/admin"],
  ])("routes a confirmed %s session to %s", async (role, destination) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ user: { role } }));
    expect(await authenticatedDestination(fetcher)).toBe(destination);
    expect(fetcher).toHaveBeenCalledWith("/api/v1/auth/me", { cache: "no-store" });
  });

  it("rejects an expired or missing session instead of navigating", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 401 }));
    await expect(authenticatedDestination(fetcher)).rejects.toThrow(
      "session could not be confirmed",
    );
  });

  it.each([{ user: { role: "ADMIN" } }, { user: null }, {}])(
    "rejects an invalid account identity: %j",
    async (body) => {
      const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));
      await expect(authenticatedDestination(fetcher)).rejects.toThrow(
        "role could not be confirmed",
      );
    },
  );

  it("surfaces an unavailable session endpoint", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("Network unavailable"));
    await expect(authenticatedDestination(fetcher)).rejects.toThrow("Network unavailable");
  });
});

describe("logout completion", () => {
  it("waits for successful revocation", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ status: "ok" }));
    await expect(endSession(fetcher)).resolves.toBeUndefined();
    expect(fetcher).toHaveBeenCalledWith("/api/v1/auth/logout", { method: "POST" });
  });

  it("surfaces a server failure for retry instead of claiming success", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
    await expect(endSession(fetcher)).rejects.toThrow("Could not sign out");
  });

  it("surfaces network failure", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("Offline"));
    await expect(endSession(fetcher)).rejects.toThrow("Offline");
  });
});
