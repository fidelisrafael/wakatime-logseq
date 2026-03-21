import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  generateTestsBadge,
  getTestsBadgeColor,
  readTotalTests,
  renderTestsBadgeSvg,
  runTestsBadgeCli,
} from "./generate-test-badge.mjs";

describe("tests badge generator", () => {
  let tempDir: string | undefined;

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = undefined;
    }
  });

  it("uses green when at least one test passed", () => {
    expect(getTestsBadgeColor(1)).toBe("#2ea043");
  });

  it("uses red when no tests are present", () => {
    expect(getTestsBadgeColor(0)).toBe("#cf222e");
  });

  it("renders an svg badge with the total test count", () => {
    const svg = renderTestsBadgeSvg(122);

    expect(svg).toContain('aria-label="tests: 122 passing"');
    expect(svg).toContain(">tests<");
    expect(svg).toContain(">122 passing<");
    expect(svg).toContain("#2ea043");
  });

  it("reads the total number of tests from a vitest json report", () => {
    tempDir = mkdtempSync(join(tmpdir(), "tests-badge-"));
    const resultsPath = join(tempDir, "test-results.json");

    writeFileSync(
      resultsPath,
      JSON.stringify({
        numTotalTests: 122,
      }),
      "utf8",
    );

    expect(readTotalTests(resultsPath)).toBe(122);
  });

  it("writes the generated badge to disk", () => {
    tempDir = mkdtempSync(join(tmpdir(), "tests-badge-"));
    const resultsPath = join(tempDir, "test-results.json");
    const badgePath = join(tempDir, "badges", "tests.svg");

    writeFileSync(
      resultsPath,
      JSON.stringify({
        numTotalTests: 122,
      }),
      "utf8",
    );

    const result = generateTestsBadge(resultsPath, badgePath);
    const badge = readFileSync(badgePath, "utf8");

    expect(result).toEqual({ totalTests: 122, badgePath });
    expect(badge).toContain('aria-label="tests: 122 passing"');
  });

  it("supports the CLI entrypoint", () => {
    tempDir = mkdtempSync(join(tmpdir(), "tests-cli-"));
    const resultsPath = join(tempDir, "test-results.json");
    const badgePath = join(tempDir, "badges", "tests.svg");
    const log = vi.fn();

    writeFileSync(
      resultsPath,
      JSON.stringify({
        numTotalTests: 122,
      }),
      "utf8",
    );

    const result = runTestsBadgeCli(resultsPath, badgePath, log);

    expect(result).toEqual({ totalTests: 122, badgePath });
    expect(log).toHaveBeenCalledWith(`Generated tests badge at ${badgePath} (122 passing)`);
  });

  it("executes the module entrypoint when argv matches the script path", async () => {
    const scriptPath = resolve(process.cwd(), "scripts", "generate-test-badge.mjs");
    const resultsPath = resolve(process.cwd(), "coverage", "test-results.json");
    const originalArgv = [...process.argv];
    mkdirSync(resolve(process.cwd(), "coverage"), { recursive: true });
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

    writeFileSync(
      resultsPath,
      JSON.stringify({
        numTotalTests: 122,
      }),
      "utf8",
    );

    process.argv[1] = scriptPath;
    await import(`${pathToFileURL(scriptPath).href}?run=${Date.now()}`);
    process.argv.splice(0, process.argv.length, ...originalArgv);

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Generated tests badge at"));
  });
});
