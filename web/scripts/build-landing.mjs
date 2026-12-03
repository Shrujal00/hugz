import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { LANGS, translateHtml } from "./landing-i18n.mjs";

const root = new URL("../../landing/", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

const include = (text, depth = 0) => {
  if (depth > 5) throw new Error("Includes nested too deep");
  return text.replace(/\{\{> ([\w./-]+)\}\}/g, (_, path) => include(read(path).replace(/\n$/, ""), depth + 1));
};

const i18n = new URL("i18n/", root);
const ready = existsSync(i18n)
  ? LANGS.filter(([code]) => existsSync(new URL(`${code}.json`, i18n)))
  : [];
const all = [["en", "English"], ...ready];
const codes = JSON.stringify(ready.map(([code]) => code));

const pick = `<script>(function(){var have=${codes};var pick=null;try{pick=localStorage.getItem("hugz:lang")}catch(e){}if(pick||location.pathname!=="/")return;var ls=(navigator.languages||[navigator.language||"en"]).map(function(l){return l.toLowerCase()});for(var i=0;i<ls.length;i++){var l=ls[i],b=l.split("-")[0];if(b==="en")return;var c=have.indexOf(l)>=0?l:(l==="zh-hk"||l==="zh-hant"||l==="zh-mo")&&have.indexOf("zh-tw")>=0?"zh-tw":have.indexOf(b)>=0?b:null;if(c){location.replace("/"+c+location.hash);return}}})();</script>`;
const choose = `<script>(function(){var s=document.getElementById("langPick");if(!s)return;s.addEventListener("change",function(){try{localStorage.setItem("hugz:lang",s.value)}catch(e){}location.href=s.value==="en"?"/":"/"+s.value})})();</script>`;

const body = include(read("page.html"));
const html = (code, dir, content) => `<!doctype html>
<html lang="${code}"${dir === "rtl" ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${all.map(([c]) => `<link rel="alternate" hreflang="${c}" href="/${c === "en" ? "" : c}">`).join("\n")}
${code === "en" ? pick : ""}
</head>
<body style="margin:0">
${content.replace("{{langs}}", all.map(([c, name]) => `<option value="${c}"${c === code ? " selected" : ""}>${name}</option>`).join(""))}
${choose}
</body>
</html>
`;

const out = new URL("../public/", import.meta.url);
writeFileSync(new URL("landing.html", out), html("en", "ltr", body));
const langDir = new URL("l/", out);
rmSync(langDir, { recursive: true, force: true });
if (ready.length) mkdirSync(langDir, { recursive: true });
for (const [code, , dir] of ready) {
  const map = JSON.parse(readFileSync(new URL(`${code}.json`, i18n), "utf8"));
  writeFileSync(new URL(`${code}.html`, langDir), html(code, dir, translateHtml(body, map)));
}
console.log(`public/landing.html built (${Math.round(body.length / 1024)} KB)${ready.length ? ` + ${ready.length} languages: ${ready.map(([c]) => c).join(", ")}` : ""}`);
