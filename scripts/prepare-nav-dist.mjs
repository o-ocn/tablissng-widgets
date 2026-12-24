import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(rootDir, ".wrangler", "nav-dist");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

copyFileSync(path.join(rootDir, "apps.html"), path.join(outDir, "index.html"));
copyFileSync(path.join(rootDir, "apps.html"), path.join(outDir, "apps.html"));
copyFileSync(path.join(rootDir, "sync-model.js"), path.join(outDir, "sync-model.js"));

const headers = [
  "/*",
  "  X-Content-Type-Options: nosniff",
  "  Referrer-Policy: strict-origin-when-cross-origin",
  "",
  "/index.html",
  "  Cache-Control: public, max-age=0, must-revalidate",
  "",
  "/apps.html",
  "  Cache-Control: public, max-age=0, must-revalidate",
  "",
  "/sync-model.js",
  "  Cache-Control: public, max-age=300, must-revalidate",
  ""
].join("\n");

writeFileSync(path.join(outDir, "_headers"), headers, "utf8");
console.log(`Prepared fuyu-nav static bundle in ${outDir}`);
