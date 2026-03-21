import { describe, expect, it } from "vitest";

import { escapeHtml, formatTimestamp, normalizePageName } from "./format";

describe("format utilities", () => {
  it("escapes HTML-sensitive characters", () => {
    expect(escapeHtml(`<div class="x">'&"</div>`)).toBe(
      "&lt;div class=&quot;x&quot;&gt;&#39;&amp;&quot;&lt;/div&gt;",
    );
  });

  it("formats empty timestamps as a placeholder", () => {
    expect(formatTimestamp(null)).toBe("Not yet");
  });

  it("normalizes extra whitespace in page names", () => {
    expect(normalizePageName("  Test   Page  Name ")).toBe("Test Page Name");
  });
});
