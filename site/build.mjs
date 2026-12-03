import { execSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const here = new URL(".", import.meta.url).pathname;
const pub = new URL("../web/public/", import.meta.url).pathname;
const dist = new URL("dist/", import.meta.url).pathname;

execSync("npm run -s landing:build", { cwd: new URL("../web/", import.meta.url).pathname, stdio: "inherit" });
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
copyFileSync(new URL("../web/src/app/favicon.ico", import.meta.url).pathname, `${dist}favicon.ico`);
for (const a of assets) {
  if (a === "/favicon.ico") continue;
  mkdirSync(dirname(dist + a.slice(1)), { recursive: true });
  copyFileSync(pub + a.slice(1), dist + a.slice(1));
}
if (existsSync(`${pub}media/demo`)) cpSync(`${pub}media/demo`, `${dist}media/demo`, { recursive: true });
console.log(`site/dist: ${pages.length} pages, ${assets.size} files`);
