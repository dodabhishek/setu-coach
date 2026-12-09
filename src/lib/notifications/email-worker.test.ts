import { beforeEach, describe, expect, it, vi } from "vitest";
import { processEmail } from "./email-worker";
import { prisma } from "@/lib/prisma";
vi.mock("@/lib/prisma", () => ({
  prisma: { emailJob: { findFirst: vi.fn(), updateMany: vi.fn() } },
}));
const provider = { send: vi.fn() };
describe("email delivery recovery", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(prisma.emailJob.findFirst).mockResolvedValue({
      id: "job1",
      text: "A notification",
      attempts: 0,
      firstAttemptAt: null,
      nextAttemptAt: new Date(),
    } as never);
    vi.mocked(prisma.emailJob.updateMany).mockResolvedValue({ count: 1 });
  });
  it("does not send when another worker claims the job", async () => {
    vi.mocked(prisma.emailJob.updateMany).mockResolvedValue({ count: 0 });
    expect(await processEmail(provider)).toBe(false);
    expect(provider.send).not.toHaveBeenCalled();
  });
  it("stops retries before the provider idempotency window expires", async () => {
    vi.mocked(prisma.emailJob.findFirst).mockResolvedValue({
      id: "job1",
      attempts: 1,
      firstAttemptAt: new Date(Date.now() - 24 * 60 * 60_000),
    } as never);
    await processEmail(provider);
    expect(provider.send).not.toHaveBeenCalled();
    expect(prisma.emailJob.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "FAILED" } }),
    );
  });
  it("reschedules outages without marking messages accepted", async () => {
    provider.send.mockRejectedValue(new Error("outage"));
    await processEmail(provider);
    expect(prisma.emailJob.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { nextAttemptAt: expect.any(Date) } }),
    );
  });
});
