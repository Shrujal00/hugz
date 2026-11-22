// Copies ../landing/index.html (the design source, also published as a preview)
// into public/landing.html as a full page.
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync(new URL("../../landing/index.html", import.meta.url), "utf8");
const body = src;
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
console.log("public/landing.html updated");
