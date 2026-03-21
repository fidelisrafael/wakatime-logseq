import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const defaultSummaryPath = resolve(projectRoot, "coverage", "coverage-summary.json");
const defaultBadgePath = resolve(projectRoot, "docs", "badges", "coverage.svg");

export function getCoverageBadgeColor(percentage) {
  if (percentage >= 95) return "#2ea043";
  if (percentage >= 90) return "#3fb950";
  if (percentage >= 80) return "#9a6700";
  if (percentage >= 70) return "#d29922";
  return "#cf222e";
}

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderCoverageBadgeSvg(percentage) {
  const label = "coverage";
  const message = `${percentage.toFixed(1)}%`;
  const color = getCoverageBadgeColor(percentage);
  const labelWidth = 66;
  const messageWidth = Math.max(48, 10 + message.length * 8);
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

export function generateCoverageBadge(summaryPath = defaultSummaryPath, badgePath = defaultBadgePath) {
  const summary = JSON.parse(readFileSync(summaryPath, "utf8"));
  const percentage = summary.total.lines.pct;
  const svg = renderCoverageBadgeSvg(percentage);

  mkdirSync(dirname(badgePath), { recursive: true });
  writeFileSync(badgePath, svg, "utf8");
  return { percentage, badgePath };
}

export function runCoverageBadgeCli(
  summaryPath = defaultSummaryPath,
  badgePath = defaultBadgePath,
  log = console.log,
) {
  const result = generateCoverageBadge(summaryPath, badgePath);
  log(`Generated coverage badge at ${result.badgePath} (${result.percentage.toFixed(1)}%)`);
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runCoverageBadgeCli();
}
