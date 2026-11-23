import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../landing/", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

const include = (text, depth = 0) => {
  if (depth > 5) throw new Error("Includes nested too deep");
  return text.replace(/\{\{> ([\w./-]+)\}\}/g, (_, path) => include(read(path).replace(/\n$/, ""), depth + 1));
};

const body = include(read("page.html"));
const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
</head>
<body style="margin:0">
${body}
</body>
</html>
`;
writeFileSync(new URL("../public/landing.html", import.meta.url), page);
console.log(`public/landing.html built (${Math.round(page.length / 1024)} KB)`);
