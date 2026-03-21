import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

async function main() {
  await mkdir(distDir, { recursive: true });

  const sourceHtmlPath = path.join(rootDir, "index.html");
  const distHtmlPath = path.join(distDir, "index.html");
  const sourceManifestPath = path.join(rootDir, "manifest.json");
  const distManifestPath = path.join(distDir, "manifest.json");
  const sourceIconPath = path.join(rootDir, "icon.svg");
  const distIconPath = path.join(distDir, "icon.svg");

  const sourceHtml = await readFile(sourceHtmlPath, "utf8");
  const distHtml = sourceHtml.replace("./dist/index.js", "./index.js");
  await writeFile(distHtmlPath, distHtml, "utf8");

  const sourceManifest = JSON.parse(await readFile(sourceManifestPath, "utf8"));
  const distManifest = {
    ...sourceManifest,
    main: "index.html",
    icon: "icon.svg",
  };
  await writeFile(distManifestPath, `${JSON.stringify(distManifest, null, 2)}\n`, "utf8");

  await copyFile(sourceIconPath, distIconPath);
}

main().catch((error) => {
  console.error("[prepare-dist] failed", error);
  process.exitCode = 1;
});
