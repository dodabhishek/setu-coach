import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DetailDialog } from "./detail-dialog";

describe("card detail dialog", () => {
  it("keeps the card trigger, close control, accessible title and detail link in reading order", () => {
    const html = renderToStaticMarkup(
      createElement(
        DetailDialog,
        {
          title: "Python Foundations",
          trigger: createElement("span", null, "View course details"),
        },
        createElement("a", { href: "/admin/cohorts" }, "Manage cohorts"),
      ),
    );
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain("View course details");
    expect(html).toContain("Python Foundations");
    expect(html).toContain('aria-label="Close details"');
    expect(html).toContain('href="/admin/cohorts"');
    expect(html.indexOf("View course details")).toBeLessThan(html.indexOf("Manage cohorts"));
  });
});
