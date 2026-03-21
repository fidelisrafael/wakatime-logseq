import { afterEach, describe, expect, it, vi } from "vitest";

import { escapeHtml, formatTimestamp, normalizePageName } from "./format";

describe("format utilities", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("escapes HTML-sensitive characters", () => {
    expect(escapeHtml(`<div class="x">'&"</div>`)).toBe(
      "&lt;div class=&quot;x&quot;&gt;&#39;&amp;&quot;&lt;/div&gt;",
    );
  });

  it("formats empty timestamps as a placeholder", () => {
    expect(formatTimestamp(null)).toBe("Not yet");
  });

  it("formats timestamps using the runtime locale", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-21T12:34:56.000Z"));

    expect(formatTimestamp(Date.UTC(2026, 2, 21, 12, 34, 56))).toBe(
      new Date(Date.UTC(2026, 2, 21, 12, 34, 56)).toLocaleString(),
    );
  });

  it("normalizes extra whitespace in page names", () => {
    expect(normalizePageName("  Test   Page  Name ")).toBe("Test Page Name");
  });
});
