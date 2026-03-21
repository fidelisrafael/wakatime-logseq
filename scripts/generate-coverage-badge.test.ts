import { describe, expect, it } from "vitest";

import {
  getCoverageBadgeColor,
  renderCoverageBadgeSvg,
} from "./generate-coverage-badge.mjs";

describe("coverage badge generator", () => {
  it("maps high coverage to a green badge", () => {
    expect(getCoverageBadgeColor(97)).toBe("#2ea043");
    expect(getCoverageBadgeColor(91)).toBe("#3fb950");
  });

  it("maps medium and low coverage to warning colors", () => {
    expect(getCoverageBadgeColor(85)).toBe("#9a6700");
    expect(getCoverageBadgeColor(72)).toBe("#d29922");
    expect(getCoverageBadgeColor(65)).toBe("#cf222e");
  });

  it("renders an svg badge with the formatted percentage", () => {
    const svg = renderCoverageBadgeSvg(85.48);

    expect(svg).toContain('aria-label="coverage: 85.5%"');
    expect(svg).toContain(">coverage<");
    expect(svg).toContain(">85.5%<");
    expect(svg).toContain("#9a6700");
  });
});
