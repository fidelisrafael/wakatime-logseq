import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  generateCoverageBadge,
  getCoverageBadgeColor,
  renderCoverageBadgeSvg,
  runCoverageBadgeCli,
} from "./generate-coverage-badge.mjs";

describe("coverage badge generator", () => {
  let tempDir: string | undefined;

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = undefined;
    }
  });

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

  it("writes the generated badge to disk from a coverage summary", () => {
    tempDir = mkdtempSync(join(tmpdir(), "coverage-badge-"));
    const summaryPath = join(tempDir, "coverage-summary.json");
    const badgePath = join(tempDir, "badges", "coverage.svg");

    writeFileSync(
      summaryPath,
      JSON.stringify({
        total: {
          lines: {
            pct: 97.4,
          },
        },
      }),
      "utf8",
    );

    const result = generateCoverageBadge(summaryPath, badgePath);
    const badge = readFileSync(badgePath, "utf8");

    expect(result).toEqual({ percentage: 97.4, badgePath });
    expect(badge).toContain('aria-label="coverage: 97.4%"');
    expect(badge).toContain("#2ea043");
  });

  it("supports the CLI entrypoint", () => {
    tempDir = mkdtempSync(join(tmpdir(), "coverage-cli-"));
    const summaryPath = join(tempDir, "coverage-summary.json");
    const badgePath = join(tempDir, "badges", "coverage.svg");
    const log = vi.fn();

    writeFileSync(
      summaryPath,
      JSON.stringify({
        total: {
          lines: {
            pct: 88.8,
          },
        },
      }),
      "utf8",
    );

    const result = runCoverageBadgeCli(summaryPath, badgePath, log);

    expect(result).toEqual({ percentage: 88.8, badgePath });
    expect(log).toHaveBeenCalledWith(`Generated coverage badge at ${badgePath} (88.8%)`);
  });

  it("executes the module entrypoint when argv matches the script path", async () => {
    const scriptPath = resolve(process.cwd(), "scripts", "generate-coverage-badge.mjs");
    const summaryPath = resolve(process.cwd(), "coverage", "coverage-summary.json");
    const originalArgv = [...process.argv];
    mkdirSync(resolve(process.cwd(), "coverage"), { recursive: true });
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

    writeFileSync(
      summaryPath,
      JSON.stringify({
        total: {
          lines: {
            pct: 91.1,
          },
        },
      }),
      "utf8",
    );

    process.argv[1] = scriptPath;
    await import(`${pathToFileURL(scriptPath).href}?run=${Date.now()}`);
    process.argv.splice(0, process.argv.length, ...originalArgv);

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Generated coverage badge at"));
  });
});
