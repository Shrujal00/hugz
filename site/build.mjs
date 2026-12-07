import { execSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const pub = fileURLToPath(new URL("../web/public/", import.meta.url));
const dist = fileURLToPath(new URL("dist/", import.meta.url));

execSync("npm run -s landing:build", { cwd: fileURLToPath(new URL("../web/", import.meta.url)), stdio: "inherit" });
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const pages = [["index.html", `${pub}landing.html`]];
if (existsSync(`${pub}l`)) for (const f of readdirSync(`${pub}l`)) pages.push([`${f.slice(0, -5)}/index.html`, `${pub}l/${f}`]);

const assets = new Set(["/favicon.ico"]);
for (const [out, src] of pages) {
  const html = readFileSync(src, "utf8");
  for (const m of html.matchAll(/\/(?:logos|media)\/[A-Za-z0-9_./-]+\.(?:svg|png|jpe?g|webp|mp4|webm|gif|ico|woff2?)/g)) assets.add(m[0]);
  mkdirSync(dirname(dist + out), { recursive: true });
  writeFileSync(dist + out, html.replace("<head>", '<head>\n<link rel="icon" href="/favicon.ico">'));
}
copyFileSync(fileURLToPath(new URL("../web/src/app/favicon.ico", import.meta.url)), `${dist}favicon.ico`);
for (const a of assets) {
  if (a === "/favicon.ico") continue;
  mkdirSync(dirname(dist + a.slice(1)), { recursive: true });
  copyFileSync(pub + a.slice(1), dist + a.slice(1));
}
if (existsSync(`${pub}media/demo`)) cpSync(`${pub}media/demo`, `${dist}media/demo`, { recursive: true });
console.log(`site/dist: ${pages.length} pages, ${assets.size} files`);
