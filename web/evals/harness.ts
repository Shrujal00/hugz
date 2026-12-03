import { mkdirSync, writeFileSync } from "node:fs";

export type Case = { suite: string; name: string; run: () => Promise<string | true> | string | true };
export type Result = { suite: string; name: string; ok: boolean; detail: string; ms: number };

export async function runCases(title: string, cases: Case[], file: string) {
  const results: Result[] = [];
  for (const c of cases) {
    const start = Date.now();
    let ok = false;
    let detail = "";
    try {
      const out = await c.run();
      ok = out === true;
      detail = out === true ? "" : out;
    } catch (err) {
      detail = err instanceof Error ? err.message.split("\n")[0] : String(err);
    }
    results.push({ suite: c.suite, name: c.name, ok, detail, ms: Date.now() - start });
    process.stdout.write(ok ? "." : "F");
  }
  process.stdout.write("\n");

  const suites = [...new Set(results.map((r) => r.suite))];
  const rows = suites.map((s) => {
    const rs = results.filter((r) => r.suite === s);
    const pass = rs.filter((r) => r.ok).length;
    return { suite: s, pass, total: rs.length, rate: pass / rs.length };
  });
  const pass = results.filter((r) => r.ok).length;
  const rate = pass / results.length;

  const md = [
    `# ${title}`,
    "",
    `Run ${new Date().toISOString()} · **${pass}/${results.length} passed (${(rate * 100).toFixed(1)}%)**`,
    "",
    "| Suite | Passed | Success rate |",
    "|---|---|---|",
    ...rows.map((r) => `| ${r.suite} | ${r.pass}/${r.total} | ${(r.rate * 100).toFixed(1)}% |`),
    "",
    ...(results.some((r) => !r.ok)
      ? ["## Failures", "", ...results.filter((r) => !r.ok).map((r) => `- **${r.suite} · ${r.name}**: ${r.detail}`), ""]
      : []),
    "## All cases",
    "",
    "| Suite | Case | Result | Time |",
    "|---|---|---|---|",
    ...results.map((r) => `| ${r.suite} | ${r.name.replace(/\|/g, "\\|")} | ${r.ok ? "✅" : "❌ " + r.detail.replace(/\|/g, "\\|").slice(0, 120)} | ${r.ms} ms |`),
    "",
  ].join("\n");

  mkdirSync("evals/results", { recursive: true });
  writeFileSync(`evals/results/${file}.md`, md);
  writeFileSync(`evals/results/${file}.json`, JSON.stringify({ at: new Date().toISOString(), pass, total: results.length, rate, suites: rows, results }, null, 2));

  console.log(`\n${title}: ${pass}/${results.length} passed (${(rate * 100).toFixed(1)}%)`);
  for (const r of rows) console.log(`  ${r.suite.padEnd(28)} ${String(r.pass).padStart(3)}/${String(r.total).padEnd(3)} ${(r.rate * 100).toFixed(0)}%`);
  for (const r of results.filter((x) => !x.ok)) console.log(`  ✗ ${r.suite} · ${r.name}: ${r.detail}`);
  console.log(`\nReport: evals/results/${file}.md`);
  return { pass, total: results.length, rate };
}

export function eq(actual: unknown, expected: unknown, label = "") {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  return a === e ? true : `${label}expected ${e}, got ${a}`;
}
