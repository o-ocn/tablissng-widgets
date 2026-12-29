import { cpSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(rootDir, ".wrangler", "nav-dist");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

copyFileSync(path.join(rootDir, "apps.html"), path.join(outDir, "index.html"));
copyFileSync(path.join(rootDir, "apps.html"), path.join(outDir, "apps.html"));
copyFileSync(path.join(rootDir, "sync-model.js"), path.join(outDir, "sync-model.js"));

cpSync(path.join(rootDir, "folio-r1"), path.join(outDir, "folio-r1"), { recursive: true });

const manifest = JSON.stringify({
  name: "浮屿 · 书签导航",
  short_name: "浮屿导航",
  description: "个人私密书签与本地服务导航",
  start_url: "/",
  scope: "/",
  display: "standalone",
  background_color: "#f8ecd9",
  theme_color: "#183f36",
  icons: [
    {
      src: "https://icons.o-ous.com/icons/bonjourr/fuyu-home.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any"
    }
  ]
}, null, 2);
writeFileSync(path.join(outDir, "manifest.webmanifest"), manifest + "\n", "utf8");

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
