import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageErrorBoundary } from "./PageErrorBoundary";

function boundaryWith(error: Error | null) {
  const boundary = new PageErrorBoundary({ label: "Equipment Lab", children: createElement("p", null, "tool body") });
  boundary.state = { error };
  return boundary;
}

describe("PageErrorBoundary", () => {
  it("keeps any thrown value as an Error", () => {
    expect(PageErrorBoundary.getDerivedStateFromError("plain text").error).toBeInstanceOf(Error);
    expect(PageErrorBoundary.getDerivedStateFromError("plain text").error?.message).toBe("plain text");
  });

  it("shows the tool when nothing has failed", () => {
    expect(renderToStaticMarkup(boundaryWith(null).render() as never)).toBe("<p>tool body</p>");
  });

  it("replaces a crashed tool with a named recovery screen instead of a blank page", () => {
    const html = renderToStaticMarkup(boundaryWith(new Error("gear list missing")).render() as never);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Equipment Lab hit a problem");
    expect(html).toContain("gear list missing");
    expect(html).toContain("Reload Equipment Lab");
    expect(html).toContain('href="/av/"');
    expect(html).not.toContain("tool body");
  });
});
