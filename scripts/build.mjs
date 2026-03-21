import esbuild from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const watch = process.argv.includes("--watch");

const buildOptions = {
  entryPoints: [path.join(rootDir, "src/index.ts")],
  bundle: true,
  outfile: path.join(rootDir, "dist/index.js"),
  format: "iife",
  platform: "browser",
  target: "es2020",
  sourcemap: true,
  logLevel: "info",
};

if (watch) {
  const ctx = await esbuild.context(buildOptions);
  await ctx.watch();
  console.log("[build] watching for changes");
} else {
  await esbuild.build(buildOptions);
}
