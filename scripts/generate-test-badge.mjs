import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const defaultResultsPath = resolve(projectRoot, "coverage", "test-results.json");
const defaultBadgePath = resolve(projectRoot, "docs", "badges", "tests.svg");

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getTestsBadgeColor(totalTests) {
  return totalTests > 0 ? "#2ea043" : "#cf222e";
}

export function renderTestsBadgeSvg(totalTests) {
  const label = "tests";
  const message = `${totalTests} passing`;
  const color = getTestsBadgeColor(totalTests);
  const labelWidth = 48;
  const messageWidth = Math.max(68, 10 + message.length * 8);
  const width = labelWidth + messageWidth;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${label}: ${message}">
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#fff" stop-opacity=".7"/>
    <stop offset=".1" stop-color="#aaa" stop-opacity=".1"/>
    <stop offset=".9" stop-opacity=".3"/>
    <stop offset="1" stop-opacity=".5"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${width}" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="20" fill="#555"/>
    <rect x="${labelWidth}" width="${messageWidth}" height="20" fill="${color}"/>
    <rect width="${width}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="11">
    <text aria-hidden="true" x="${labelWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${escapeXml(label)}</text>
    <text x="${labelWidth / 2}" y="14">${escapeXml(label)}</text>
    <text aria-hidden="true" x="${labelWidth + messageWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${escapeXml(message)}</text>
    <text x="${labelWidth + messageWidth / 2}" y="14">${escapeXml(message)}</text>
  </g>
</svg>
`;
}

export function readTotalTests(resultsPath = defaultResultsPath) {
  const payload = JSON.parse(readFileSync(resultsPath, "utf8"));
  return payload.numTotalTests;
}

export function generateTestsBadge(resultsPath = defaultResultsPath, badgePath = defaultBadgePath) {
  const totalTests = readTotalTests(resultsPath);
  const svg = renderTestsBadgeSvg(totalTests);

  mkdirSync(dirname(badgePath), { recursive: true });
  writeFileSync(badgePath, svg, "utf8");
  return { totalTests, badgePath };
}

export function runTestsBadgeCli(
  resultsPath = defaultResultsPath,
  badgePath = defaultBadgePath,
  log = console.log,
) {
  const result = generateTestsBadge(resultsPath, badgePath);
  log(`Generated tests badge at ${result.badgePath} (${result.totalTests} passing)`);
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runTestsBadgeCli();
}
