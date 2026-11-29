declare module "fast-formula-parser" {
  type Ref = { sheet?: string; row: number; col: number };
  type RangeRef = { sheet?: string; from: { row: number; col: number }; to: { row: number; col: number } };
  export default class FormulaParser {
    constructor(config: { onCell: (ref: Ref) => unknown; onRange: (ref: RangeRef) => unknown[][]; functions?: Record<string, (...args: unknown[]) => unknown> });
    parse(formula: string, position: { sheet: string; row: number; col: number }, allowReturnArray?: boolean): unknown;
  }
  export class FormulaError {
    error: string;
  }
}
