import { describe, expect, it, vi } from "vitest";
import { createEmailProvider } from "./email";
describe("email provider", () => {
  it("uses a stable idempotency key and plain text payload for retries", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response(JSON.stringify({ id: "provider1" })));
    const provider = createEmailProvider("secret", "SetuCoach <coach@example.com>", fetchImpl);
    const job = {
      id: "job1",
      recipient: "learner@example.com",
      subject: "Feedback",
      text: "Open your account.",
    };
    await provider.send(job);
    await provider.send(job);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0][1]?.body).toBe(fetchImpl.mock.calls[1][1]?.body);
    expect(fetchImpl.mock.calls[0][1]?.headers).toEqual(
      expect.objectContaining({ "Idempotency-Key": "setucoach/job1" }),
    );
  });
  it("surfaces provider outages for worker retries", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 503 }));
    await expect(
      createEmailProvider("secret", "coach@example.com", fetchImpl).send({
        id: "job1",
        recipient: "learner@example.com",
        subject: "Feedback",
        text: "Open account",
      }),
    ).rejects.toThrow("rejected request");
  });
});
