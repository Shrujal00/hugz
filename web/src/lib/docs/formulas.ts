import type ExcelJS from "exceljs";
import FormulaParser, { FormulaError } from "fast-formula-parser";

type Primitive = number | string | boolean | null;

function plain(v: ExcelJS.CellValue): Primitive | { formula: string } {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
  if (v instanceof Date) return (v.getTime() - Date.UTC(1899, 11, 30)) / 86400000;
  if (typeof v === "object") {
    if ("formula" in v && typeof v.formula === "string") return { formula: v.formula };
    if ("sharedFormula" in v) return { formula: "" };
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    if ("error" in v) return null;
  }
  return null;
}

export function computeFormulas(wb: ExcelJS.Workbook) {
  const cache = new Map<string, Primitive>();
  const visiting = new Set<string>();
  const sheetOf = (name?: string, fallback?: ExcelJS.Worksheet) => (name ? wb.getWorksheet(name) : fallback) ?? fallback;
  let current: ExcelJS.Worksheet | undefined;

  const valueAt = (ws: ExcelJS.Worksheet, row: number, col: number): Primitive => {
    const key = `${ws.name}!${row}:${col}`;
    if (cache.has(key)) return cache.get(key)!;
    const cell = ws.getCell(row, col);
    const p = plain(cell.value);
    if (p && typeof p === "object") {
      if (!p.formula || visiting.has(key)) return null;
      visiting.add(key);
      const saved = current;
      current = ws;
      let result: Primitive = null;
      try {
        const out = parser.parse(p.formula, { sheet: ws.name, row, col });
        result = out instanceof FormulaError || (out && typeof out === "object") ? null : (out as Primitive);
        if (out instanceof FormulaError) cell.value = { formula: p.formula, result: { error: out.error } } as ExcelJS.CellFormulaValue;
        else if (result !== null) cell.value = { formula: p.formula, result } as ExcelJS.CellFormulaValue;
      } catch {
        const existing = (cell.value as { result?: unknown }).result;
        result = typeof existing === "number" || typeof existing === "string" || typeof existing === "boolean" ? existing : null;
      }
      current = saved;
      visiting.delete(key);
      cache.set(key, result);
      return result;
    }
    cache.set(key, p as Primitive);
    return p as Primitive;
  };

  const parser = new FormulaParser({
    onCell: (ref) => {
      const ws = sheetOf(ref.sheet, current);
      return ws ? valueAt(ws, ref.row, ref.col) : null;
    },
    onRange: (ref) => {
      const ws = sheetOf(ref.sheet, current);
      if (!ws) return [[]];
      const lastRow = Math.min(ref.to.row, Math.max(ws.actualRowCount, ws.rowCount));
      const lastCol = Math.min(ref.to.col, Math.max(ws.actualColumnCount, ws.columnCount));
      const rows: Primitive[][] = [];
      for (let r = ref.from.row; r <= lastRow; r++) {
        const line: Primitive[] = [];
        for (let c = ref.from.col; c <= lastCol; c++) line.push(valueAt(ws, r, c));
        rows.push(line);
      }
      return rows;
    },
  });

  wb.eachSheet((ws) =>
    ws.eachRow((row, r) =>
      row.eachCell((cell, c) => {
        if (cell.value && typeof cell.value === "object" && "formula" in cell.value) valueAt(ws, r, c);
      }),
    ),
  );
}
