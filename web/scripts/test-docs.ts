import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { applyEdits, previewHtml, readAsText, renderFrom, shiftRows, type DocState, type EditOp } from "../src/lib/docs/engine";
import { renderXlsx } from "../src/lib/docs/render";

const out = mkdtempSync(join(tmpdir(), "hugz-docs-"));
let fails = 0;
const ok = (cond: boolean, msg: string) => {
  console.log(cond ? "PASS" : "FAIL", msg);
  if (!cond) fails++;
};
const noPdf = async () => Buffer.alloc(0);
const run = async (s: DocState, ops: EditOp[]) => {
  const r = await applyEdits(s, ops, noPdf);
  return { ...s, spec: r.spec, data: r.data, origin: r.origin };
};
const refuses = async (s: DocState, ops: EditOp[], hint: string) => {
  try {
    await run(s, ops);
    return false;
  } catch (e) {
    return String(e).includes(hint);
  }
};

const MD = "# Trip plan\n\nA **3-day** plan for _Goa_, with a [map](https://example.com).\n\n| Item | Cost |\n|---|---|\n| Hotel | ₹9,000 |\n\n1. Book train\n2. Pack\n   - charger\n\n- [x] Leave request\n- [ ] Snacks\n";

async function main() {
  const shifts: [string, number, number, string | null, string][] = [
    ["SUM(B2:B5)", 4, 1, null, "SUM(B2:B4)"],
    ["B10*2+$C$12", 3, 2, null, "B8*2+$C$10"],
    ["A1+A2", 5, 1, null, "A1+A2"],
    ["Data!B9+B9", 2, 3, "Data", "Data!B6+B9"],
    ["'My Sheet'!A10", 1, 1, "My Sheet", "'My Sheet'!A9"],
    ["LOG10(B20)", 2, 1, null, "LOG10(B19)"],
  ];
  ok(shifts.every(([f, a, n, sh, want]) => shiftRows(f, a, n, sh) === want), "formulas follow deleted rows");

  const md = await run({ kind: "md", origin: "hugz", spec: { text: "# Notes\n\nBuy milk." }, data: Buffer.from(""), name: "Notes.md" }, [
    { op: "replaceText", find: "milk", replace: "eggs", all: false },
    { op: "append", content: "- Call mum" },
  ]);
  const mdText = await readAsText(md);
  ok(mdText.includes("Buy eggs.") && mdText.includes("Call mum"), "markdown replace + append");

  const spec = { markdown: MD };
  const madeDocx = await renderFrom("docx", spec, "Trip.docx");
  writeFileSync(join(out, "trip.docx"), madeDocx);
  const docx = await run({ kind: "docx", origin: "hugz", spec, data: madeDocx, name: "Trip.docx" }, [{ op: "replaceText", find: "Goa", replace: "Kerala", all: true }]);
  ok((await readAsText(docx)).includes("Kerala"), "Word made by Hugz: replace");

  const upload = await run({ kind: "docx", origin: "upload", spec: null, data: madeDocx, name: "Trip.docx" }, [
    { op: "replaceText", find: "3-day plan for Goa", replace: "4-day plan for Kerala", all: false },
    { op: "append", content: "Added by Hugz" },
  ]);
  const upText = await readAsText(upload);
  ok(upText.includes("4-day plan for Kerala") && upText.includes("Added by Hugz"), "uploaded Word: replace across styled runs + append");
  ok((await previewHtml(upload)).includes("Kerala"), "Word preview");

  const sheet = await renderXlsx([
    { name: "Budget", header: true, rows: [["Item", "Cost"], ["Hotel", 9000], ["Food", 4500], ["Total", "=SUM(B2:B3)"], ["Bad", "=1/0"]] },
    { name: "Summary", header: false, rows: [["Double", "=Budget!B4*2"], ["Check", '=IF(Budget!B4>10000,"over","ok")']] },
  ]);
  const xl0: DocState = { kind: "xlsx", origin: "hugz", spec: null, data: sheet, name: "Budget.xlsx" };
  const t0 = await readAsText(xl0);
  ok(t0.includes("=SUM(B2:B3) → 13500") && t0.includes("→ 27000") && t0.includes("→ over") && t0.includes("#DIV/0!"), "Excel formulas get values, errors read as errors");
  const xl = await run(xl0, [
    { op: "deleteRows", from: 5, count: 1 },
    { op: "appendRows", rows: [["Travel", 3000]] },
    { op: "setCells", cells: { A6: "Total", B6: "=SUM(B2:B5)", B4: null, A4: "Shopping" } },
    { op: "setCells", cells: { B4: 2000 } },
    { op: "formatCells", range: "A6:B6", bold: true },
    { op: "addSheet", sheet: { name: "Notes", rows: [["Note"], ["Book early"]], header: true } },
  ]);
  const t1 = await readAsText(xl);
  ok(t1.includes("=SUM(B2:B5) → 18500") && t1.includes('Sheet "Notes"'), "Excel edits recalculate");
  ok((await previewHtml(xl)).includes("18500"), "Excel preview shows values");
  writeFileSync(join(out, "budget.xlsx"), xl.data);

  const deck = { theme: "light", accent: "grape", slides: [{ layout: "title", title: "Goa trip" }, { layout: "bullets", title: "Plan", bullets: ["Beaches"] }] };
  const madePptx = await renderFrom("pptx", deck, "Deck.pptx");
  const pp = await run({ kind: "pptx", origin: "hugz", spec: deck, data: madePptx, name: "Deck.pptx" }, [
    { op: "addSlide", slide: { layout: "stats", title: "Numbers", stats: [{ value: "3", label: "Days" }] } },
    { op: "setDeckStyle", theme: "dark", accent: "mint" },
    { op: "replaceText", find: "Goa", replace: "Kerala", all: true },
    { op: "moveSlide", from: 3, to: 2 },
  ]);
  const ppText = await readAsText(pp);
  ok(ppText.includes("Kerala") && ppText.includes("theme dark") && ppText.indexOf("Numbers") < ppText.indexOf("Plan"), "PowerPoint made by Hugz: add, style, replace, move");
  writeFileSync(join(out, "deck.pptx"), pp.data);
  const ppu: DocState = { kind: "pptx", origin: "upload", spec: null, data: madePptx, name: "Up.pptx" };
  ok((await readAsText(await run(ppu, [{ op: "replaceText", find: "Goa trip", replace: "Kerala trip", all: true }]))).includes("Kerala trip"), "uploaded PowerPoint: replace keeps design");
  ok(await refuses(ppu, [{ op: "deleteSlide", index: 1 }], "rebuild"), "uploaded PowerPoint explains it can't restructure");

  const f = await PDFDocument.create();
  const page = f.addPage([595, 842]);
  const form = f.getForm();
  form.createTextField("full_name").addToPage(page, { x: 60, y: 700, width: 300, height: 24 });
  form.createCheckBox("agree").addToPage(page, { x: 60, y: 650, width: 18, height: 18 });
  page.drawText("Application form", { x: 60, y: 760, size: 20 });
  let pdf: DocState = { kind: "pdf", origin: "upload", spec: null, data: Buffer.from(await f.save()), name: "Form.pdf" };
  const before = await readAsText(pdf);
  ok(before.includes('"full_name" [text]') && before.includes("Application form"), "PDF text + form fields");
  pdf = await run(pdf, [
    { op: "fillForm", fields: { full_name: "Sam Rao", agree: true } },
    { op: "addText", page: 1, text: "Signed by Hugz", y: 600, size: 11 },
    { op: "append", content: "# Extra page\n\nNotes." },
  ]);
  const after = await readAsText(pdf);
  ok(after.includes("= Sam Rao") && after.includes('"agree" [checkbox] = true') && after.includes("Extra page"), "PDF fill form, write, add page");
  pdf = await run(pdf, [{ op: "deletePages", pages: [2] }, { op: "rotatePages", pages: [1], degrees: 90 }]);
  ok(!(await readAsText(pdf)).includes("Extra page"), "PDF delete + rotate pages");
  ok(await refuses(pdf, [{ op: "replaceText", find: "x", replace: "y", all: false }], "addText"), "PDF explains text can't change in place");
  writeFileSync(join(out, "form.pdf"), pdf.data);
  const made = await renderFrom("pdf", { markdown: MD }, "Plan.pdf");
  writeFileSync(join(out, "plan.pdf"), made);
  ok(made.subarray(0, 5).toString() === "%PDF-", "PDF from Markdown");

  console.log(`files in ${out}`);
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  process.exit(fails ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
