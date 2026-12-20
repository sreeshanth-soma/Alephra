// Gives tests saved before upload picked a standard name (`standardName`, Dec 2026) their name, so Home, the body and
// chat group them with the same test from other labs. Untagged tests otherwise all read as "other".
// Only each row's section, printed name and unit are sent: no values, no dates, no patient details. The instruction
// is the upload model's own standardName line, and the answer is checked against the same list.
//
//   npx tsx scripts/tag-old-reports.ts bench [runs=3]      accuracy on the extraction fixtures (gate: 100%, as upload)
//   TAG_MODEL=report uses the upload model instead of the chat model.
//   npx tsx scripts/tag-old-reports.ts tag <in.json> <out.json>
//       in:  [{ "id": "...", "extractedData": "<the stored JSON string>" }, ...]
//       out: the same rows with standardName filled in on every test, and nothing else changed. Prints the mapping.
// Reading and writing the database is left to the caller (psql), so the same file goes to the test branch and live.
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Output, generateText } from "ai";
import { z } from "zod";
import { INSTRUCTIONS } from "../lib/ai/extract-report";
import { chatModel, chatProviderOptions, reportModel, reportProviderOptions } from "../lib/ai/models";
import { STANDARD_TEST_KEYS } from "../lib/ai/standard-tests";

const root = path.resolve(__dirname, "..");
createRequire(path.join(root, "package.json"))("@next/env").loadEnvConfig(root);

type Row = { section: string; name: string; unit: string };

const STANDARD_LINE = INSTRUCTIONS.split("\n").find((l) => l.startsWith("- standardName:"))!;
const SYSTEM = `You are given the test rows of one medical report, without their values. For each row, pick the standard test it measures.
${STANDARD_LINE}
- The section heading and unit tell you what was tested: a row under a urine heading is a urine test.
- Answer once per row, in order, with the row's number.`;

const useReport = process.env.TAG_MODEL === "report";

const schema = z.object({
  rows: z.array(z.object({ n: z.number().int(), standardName: z.enum(STANDARD_TEST_KEYS) })),
});

/** One call per report. Returns a standard name per row, in order; throws if any row is missing. */
async function tag(rows: Row[]): Promise<string[]> {
  const lines = rows.map((r, i) => `${i + 1}. ${[r.section && `[${r.section}]`, r.name, r.unit && `(${r.unit})`].filter(Boolean).join(" ")}`);
  const { output } = await generateText({
    model: useReport ? reportModel() : chatModel(),
    system: SYSTEM,
    prompt: lines.join("\n"),
    output: Output.object({ schema }),
    providerOptions: useReport ? reportProviderOptions() : chatProviderOptions(),
  });
  const byN = new Map(output.rows.map((r) => [r.n, r.standardName]));
  return rows.map((_, i) => {
    const key = byN.get(i + 1);
    if (!key) throw new Error(`no answer for row ${i + 1}`);
    return key;
  });
}

/** Section headings for a fixture's rows, from its HTML: the last heading above each table row. */
async function fixtureSections(file: string) {
  const html = await readFile(path.join(root, "scripts/fixtures", file), "utf8");
  const text = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
  const sections = new Map<string, string>();
  let section = "";
  for (const m of html.matchAll(/<h[234][^>]*>([\s\S]*?)<\/h[234]>|<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    if (m[1] !== undefined) section = text(m[1]);
    else {
      const first = m[2].match(/<td[^>]*>([\s\S]*?)<\/td>/);
      if (first && !sections.has(text(first[1]))) sections.set(text(first[1]), section);
    }
  }
  return sections;
}

async function bench(runs: number) {
  let right = 0;
  let all = 0;
  for (const name of ["lab-report", "lab-variants", "discharge"]) {
    const expected: { tests: { name: string; unit: string; standardName: string }[] } = JSON.parse(
      await readFile(path.join(root, "scripts/fixtures", `${name}.expected.json`), "utf8"),
    );
    const sections = await fixtureSections(`${name}.html`);
    const rows = expected.tests.map((t) => ({ section: sections.get(t.name) ?? "", name: t.name, unit: t.unit }));
    for (let run = 1; run <= runs; run++) {
      const started = Date.now();
      const got = await tag(rows);
      const misses = expected.tests.flatMap((t, i) => (got[i] === t.standardName ? [] : [`${t.name} -> ${got[i]} (want ${t.standardName})`]));
      right += rows.length - misses.length;
      all += rows.length;
      console.log(`${name} run ${run}: ${rows.length - misses.length}/${rows.length} in ${((Date.now() - started) / 1000).toFixed(1)} s${misses.length ? "  " + misses.join("; ") : ""}`);
    }
  }
  console.log(`standardName correct: ${right}/${all}`);
  if (right !== all) process.exitCode = 1;
}

async function tagFile(inPath: string, outPath: string) {
  const reports: { id: string; extractedData: string }[] = JSON.parse(await readFile(inPath, "utf8"));
  const out = [];
  for (const r of reports) {
    const data = JSON.parse(r.extractedData);
    const tests: (Row & { standardName?: string })[] = data.tests ?? [];
    if (!tests.length || tests.every((t) => t.standardName)) continue;
    const keys = await tag(tests.map((t) => ({ section: t.section ?? "", name: t.name ?? "", unit: t.unit ?? "" })));
    console.log(`\n${r.id}: ${tests.length} tests`);
    tests.forEach((t, i) => console.log(`  ${[t.section, t.name, t.unit].filter(Boolean).join(" | ")}  ->  ${keys[i]}`));
    data.tests = tests.map((t, i) => ({ ...t, standardName: keys[i] }));
    out.push({ ...r, extractedData: JSON.stringify(data) }); // any other field (a checksum) passes through
  }
  await writeFile(outPath, JSON.stringify(out));
  console.log(`\n${out.length} reports tagged, written to ${outPath}`);
}

const [mode, a, b] = process.argv.slice(2);
if (mode === "bench") bench(Number(a ?? 3));
else if (mode === "tag" && a && b) tagFile(a, b);
else console.log("Usage: tag-old-reports.ts bench [runs] | tag <in.json> <out.json>");
