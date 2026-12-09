import { describe, expect, it } from "vitest";
import { renderCertificate } from "./render";

describe("certificate rendering", () => {
  it("escapes user content so downloads cannot contain executable markup", () => {
    const svg = renderCertificate({
      name: '<script>alert("x")</script>',
      course: "A & B",
      issuedDate: "2026-12-09",
      verificationId: "abc",
    });
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("A &amp; B");
  });
});
