// Before/after benchmark for an extraction change (step 3, phase 2: `standardName` per test and `notes`).
// "after" is the app's own extractReport(); "before" is the same call with those two fields and their two
// instruction lines taken out. The two run alternately on every fixture, so Azure latency drift hits both alike.
// Gate (fixed before running): values, units, flags, medicines and dates no worse than before; median total time
// within +10%. Also reported: standardName accuracy and whether notes carry the findings.
// Usage: npx tsx scripts/bench-extraction.ts [runs=3]   (BENCH_TAG=x adds a suffix to the results file)
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Output, generateText, streamText } from "ai";
import { z } from "zod";
import { INSTRUCTIONS, extractReport } from "../lib/ai/extract-report";
import { reportModel, reportProviderOptions } from "../lib/ai/models";
import { reportExtractionSchema } from "../lib/ai/report-schema";

const root = path.resolve(__dirname, "..");
createRequire(path.join(root, "package.json"))("@next/env").loadEnvConfig(root);

const RUNS = Number(process.argv[2] ?? 3);
const fx = (f: string) => path.join(root, "scripts/fixtures", f);
const ms = (t: number) => Math.round(performance.now() - t);

// ---------- the two setups ----------
const testRow = reportExtractionSchema.shape.tests.element;
const beforeSchema = reportExtractionSchema.omit({ notes: true }).extend({ tests: z.array(testRow.omit({ standardName: true })) });
const beforeInstructions = INSTRUCTIONS.split("\n").filter((l) => !/^- (standardName|notes):/.test(l)).join("\n");
if (beforeInstructions === INSTRUCTIONS) throw new Error("before instructions are the same as after");

type Variant = "before" | "after";
function run(variant: Variant, data: Uint8Array, mediaType: string) {
  if (variant === "after") return extractReport(data, mediaType);
  return streamText({
    model: reportModel(),
    system: beforeInstructions,
    messages: [{ role: "user", content: [{ type: "file", data, mediaType }] }],
    output: Output.object({ schema: beforeSchema }),
    providerOptions: reportProviderOptions(),
  });
}

// ---------- scoring ----------
type ExpTest = { name: string; value: string; unit: string; flag: string; standardName?: string };
type Expected = {
  reportDate: string;
  reportDateAlso?: string[];
  tests: ExpTest[];
  medicines: { name: string; dosage?: string; dosageMatch?: string }[];
  notesMust?: string[];
  notesMustNot?: string[];
};
type Row = { name: string; value: string; unit: string; flag: string; standardName?: string };
type Extraction = { isMedicalReport: boolean; rejectReason: string; reportDate: string; tests: Row[]; medicines: any[]; notes?: string };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const unitNorm = (s: string) => s.toLowerCase().replace(/[µμ]/g, "u").replace(/\s/g, "");
const num = (s: string) => parseFloat(s.replace(/,/g, ""));
const sameValue = (a: string, b: string) => (isNaN(num(b)) || /[a-z]/i.test(b) ? norm(a) === norm(b) : num(a) === num(b));

function score(r: Extraction, exp: Expected) {
  const used = new Set<number>();
  const pick = (ok: (t: Row) => boolean) => r.tests.findIndex((t, k) => !used.has(k) && ok(t));
  let values = 0, units = 0, flags = 0, std = 0;
  const misses: string[] = [], stdMisses: string[] = [];
  for (const e of exp.tests) {
    const n = norm(e.name);
    const named = (t: Row) =>
      norm(t.name) === n || (n.length >= 3 && norm(t.name).length >= 3 && (norm(t.name).includes(n) || n.includes(norm(t.name))));
    // Same name and value first (the discharge summary has three platelet rows), then name, then a numeric value + unit.
    let i = pick((t) => norm(t.name) === n && sameValue(t.value, e.value));
    if (i < 0) i = pick((t) => named(t) && sameValue(t.value, e.value));
    if (i < 0) i = pick(named);
    if (i < 0 && !isNaN(num(e.value))) i = pick((t) => sameValue(t.value, e.value) && unitNorm(t.unit) === unitNorm(e.unit));
    if (i < 0) { misses.push(`${e.name}: missing`); continue; }
    used.add(i);
    const t = r.tests[i];
    if (sameValue(t.value, e.value)) values++; else misses.push(`${e.name}: value ${t.value}`);
    if (unitNorm(t.unit) === unitNorm(e.unit)) units++; else misses.push(`${e.name}: unit "${t.unit}"`);
    if (t.flag === e.flag) flags++; else misses.push(`${e.name}: flag ${t.flag}`);
    if (e.standardName && t.standardName !== undefined) {
      if (t.standardName === e.standardName) std++; else stdMisses.push(`${e.name} -> ${t.standardName} (want ${e.standardName})`);
    }
  }
  const extras = r.tests.filter((_, k) => !used.has(k)).map((t) => `${t.name}=${t.value}`);
  const meds = exp.medicines.filter((e) =>
    r.medicines.some(
      (m) =>
        m.name.toLowerCase().includes(e.name.toLowerCase()) &&
        (e.dosageMatch ? new RegExp(e.dosageMatch, "i").test(m.dosage) : norm(m.dosage) === norm(e.dosage ?? "")),
    ),
  ).length;
  const dateOk = r.reportDate === exp.reportDate || (exp.reportDateAlso ?? []).includes(r.reportDate);
  const out: any = {
    values, units, flags, of: exp.tests.length, medicines: meds, medicinesOf: exp.medicines.length, dateOk,
    extras, misses,
  };
  if (r.notes !== undefined) {
    out.notesMissing = (exp.notesMust ?? []).filter((re) => !new RegExp(re, "i").test(r.notes!));
    out.notesUnwanted = (exp.notesMustNot ?? []).filter((re) => new RegExp(re, "i").test(r.notes!));
    out.notesChars = r.notes.length;
  }
  if (exp.tests.some((e) => e.standardName) && r.tests.some((t) => t.standardName !== undefined)) {
    out.standardName = std;
    out.stdMisses = stdMisses;
  }
  return out;
}

const files = [
  { file: "lab-report.pdf", mediaType: "application/pdf", expected: "lab-report.expected.json" },
  { file: "lab-photo.jpg", mediaType: "image/jpeg", expected: "lab-report.expected.json" },
  { file: "lab-variants.pdf", mediaType: "application/pdf", expected: "lab-variants.expected.json" },
  { file: "radiology.pdf", mediaType: "application/pdf", expected: "radiology.expected.json" },
  { file: "discharge.pdf", mediaType: "application/pdf", expected: "discharge.expected.json" },
  { file: "invoice.pdf", mediaType: "application/pdf", expected: null },
];

async function once(variant: Variant, f: (typeof files)[number], data: Uint8Array, exp: Expected | null, runNo: number) {
  const t = performance.now();
  try {
    const result = run(variant, data, f.mediaType);
    let firstRowMs = 0;
    for await (const partial of result.partialOutputStream as AsyncIterable<any>) {
      if (!firstRowMs && (partial?.tests?.length ?? 0) >= 2) firstRowMs = ms(t);
    }
    const report = (await result.output) as Extraction;
    const usage = await result.usage;
    const row: any = {
      variant, file: f.file, run: runNo, firstRowMs: firstRowMs || undefined, totalMs: ms(t),
      tokens: { in: usage.inputTokens, out: usage.outputTokens, reasoning: usage.outputTokenDetails?.reasoningTokens },
      isMedicalReport: report.isMedicalReport,
    };
    if (exp) Object.assign(row, score(report, exp));
    else row.rejected = !report.isMedicalReport;
    row.raw = report; // so a scoring fix can be re-applied without new calls
    const s = exp
      ? `values ${row.values}/${row.of} units ${row.units}/${row.of} flags ${row.flags}/${row.of} meds ${row.medicines}/${row.medicinesOf} date ${row.dateOk ? "ok" : "WRONG"}` +
        (row.standardName !== undefined ? ` std ${row.standardName}/${row.of}` : "") +
        (row.notesMissing ? ` notes ${row.notesMissing.length || row.notesUnwanted.length ? `MISSING[${row.notesMissing}] UNWANTED[${row.notesUnwanted}]` : "ok"}` : "") +
        (row.extras.length ? ` extras ${row.extras.length}` : "") +
        (row.misses.length ? ` | ${row.misses.join(", ")}` : "") +
        (row.stdMisses?.length ? ` | std: ${row.stdMisses.join(", ")}` : "")
      : `rejected=${row.rejected}`;
    console.log(`${variant.padEnd(6)} ${f.file.padEnd(17)} run ${runNo}: first row ${row.firstRowMs ?? "-"} ms, done ${row.totalMs} ms, out ${usage.outputTokens} tok | ${s}`);
    return row;
  } catch (e: any) {
    console.log(`${variant.padEnd(6)} ${f.file.padEnd(17)} run ${runNo}: ERROR ${e.message.slice(0, 200)}`);
    return { variant, file: f.file, run: runNo, error: e.message.slice(0, 300) };
  }
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
};

async function main() {
  const settings = `${reportModel().modelId} / effort ${reportProviderOptions().azure.reasoningEffort}`;
  console.log("report model:", settings);
  await generateText({ model: reportModel(), prompt: "Reply with ok.", providerOptions: reportProviderOptions() as any });

  const rows: any[] = [];
  for (let r = 1; r <= RUNS; r++) {
    for (const f of files) {
      if (!f.expected && r > 1) continue; // the invoice only needs to be rejected once per setup
      const data = new Uint8Array(await readFile(fx(f.file)));
      const exp: Expected | null = f.expected ? JSON.parse(await readFile(fx(f.expected), "utf8")) : null;
      const order: Variant[] = r % 2 ? ["before", "after"] : ["after", "before"];
      for (const v of order) rows.push(await once(v, f, data, exp, r));
    }
  }

  // ---------- summary ----------
  const summary: any = { perFile: {}, totals: {} };
  const ok = rows.filter((x) => !x.error);
  for (const v of ["before", "after"] as Variant[]) {
    const mine = ok.filter((x) => x.variant === v && x.of !== undefined);
    summary.totals[v] = {
      cells: mine.reduce((a, x) => a + x.values + x.units + x.flags, 0),
      cellsOf: mine.reduce((a, x) => a + 3 * x.of, 0),
      medicines: mine.reduce((a, x) => a + x.medicines, 0),
      medicinesOf: mine.reduce((a, x) => a + x.medicinesOf, 0),
      dates: mine.filter((x) => x.dateOk).length,
      datesOf: mine.length,
      errors: rows.filter((x) => x.variant === v && x.error).length,
      invoiceRejected: ok.filter((x) => x.variant === v && x.rejected !== undefined).every((x) => x.rejected),
    };
    if (v === "after") {
      const withStd = mine.filter((x) => x.standardName !== undefined);
      summary.totals.after.standardName = withStd.reduce((a, x) => a + x.standardName, 0);
      summary.totals.after.standardNameOf = withStd.reduce((a, x) => a + x.of, 0);
      summary.totals.after.notesChecks = mine.reduce((a, x) => a + (x.notesMissing?.length ?? 0) + (x.notesUnwanted?.length ?? 0), 0);
    }
  }
  for (const f of files.filter((f) => f.expected)) {
    const per: any = {};
    for (const v of ["before", "after"] as Variant[]) {
      const mine = ok.filter((x) => x.variant === v && x.file === f.file);
      per[v] = {
        totalMsMedian: median(mine.map((x) => x.totalMs)),
        firstRowMsMedian: median(mine.filter((x) => x.firstRowMs).map((x) => x.firstRowMs)),
        outTokensMedian: median(mine.map((x) => x.tokens.out)),
      };
    }
    per.timeRatio = +(per.after.totalMsMedian / per.before.totalMsMedian).toFixed(3);
    summary.perFile[f.file] = per;
  }
  const sum = (v: Variant) => Object.values(summary.perFile).reduce((a: number, p: any) => a + p[v].totalMsMedian, 0);
  summary.timeRatioAll = +(sum("after") / sum("before")).toFixed(3);
  const b = summary.totals.before, a = summary.totals.after;
  summary.gate = {
    accuracyNotWorse: a.cells >= b.cells && a.medicines >= b.medicines && a.dates >= b.dates && a.errors <= b.errors && a.invoiceRejected,
    timeWithin10pct: summary.timeRatioAll <= 1.1,
  };

  console.log("\nper file (median ms, before -> after):");
  for (const [file, p] of Object.entries<any>(summary.perFile)) {
    console.log(
      `  ${file.padEnd(17)} total ${p.before.totalMsMedian} -> ${p.after.totalMsMedian} (x${p.timeRatio}), first row ${p.before.firstRowMsMedian} -> ${p.after.firstRowMsMedian}, out tokens ${p.before.outTokensMedian} -> ${p.after.outTokensMedian}`,
    );
  }
  console.log("totals:", JSON.stringify(summary.totals));
  console.log(`all files time ratio x${summary.timeRatioAll}; gate:`, summary.gate);

  const dir = path.join(root, "scripts/bench-results");
  await mkdir(dir, { recursive: true });
  const tag = process.env.BENCH_TAG ? `-${process.env.BENCH_TAG}` : "";
  const file = path.join(dir, `extraction-${new Date().toISOString().slice(0, 10)}${tag}.json`);
  await writeFile(file, JSON.stringify({ at: new Date().toISOString(), runs: RUNS, settings, summary, rows }, null, 1));
  console.log("saved", path.relative(root, file));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
