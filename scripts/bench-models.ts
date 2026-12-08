// Azure model benchmark on the synthetic fixtures. Uses the app's own lib/ai modules. No Gemini.
// Usage: npx tsx scripts/bench-models.ts [runs=2]
// Writes scripts/bench-results/azure-<date>[-$BENCH_TAG].json and prints a summary.
// To try another setting for one run, put it on the command line (it overrides .env.local), e.g.
//   AZURE_EFFORT_REPORT=none BENCH_TAG=report-none npx tsx scripts/bench-models.ts
// Earlier comparisons that led to this setup: azure-2026-12-08-single-call.json (astra vs sol, with and without
// OCR) and azure-2026-12-08-ocr-chunks.json (OCR + parallel luna calls). See docs/benchmarks.md.
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { embed, generateText, streamText } from "ai";
import { extractReport } from "../lib/ai/extract-report";
import {
  chatModel,
  embeddingModel,
  embeddingProviderOptions,
  chatProviderOptions,
  reportModel,
  reportProviderOptions,
  voiceProviderOptions,
  voiceModel,
} from "../lib/ai/models";
import { reportToContext } from "../lib/ai/report-context";
import type { ReportExtraction } from "../lib/ai/report-schema";

const root = path.resolve(__dirname, "..");
createRequire(path.join(root, "package.json"))("@next/env").loadEnvConfig(root);

const RUNS = Number(process.argv[2] ?? 2);
const fx = (f: string) => path.join(root, "scripts/fixtures", f);
const ms = (t: number) => Math.round(performance.now() - t);

type Expected = {
  reportDate: string;
  tests: { name: string; value: string; unit: string; flag: string }[];
  medicines: { name: string; dosage: string }[];
};

// ---------- scoring against scripts/fixtures/lab-report.expected.json ----------
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const unitNorm = (s: string) => s.toLowerCase().replace(/[µμ]/g, "u").replace(/\s/g, "");
const num = (s: string) => parseFloat(s.replace(/,/g, ""));

function score(r: ReportExtraction, exp: Expected) {
  const used = new Set<number>();
  let values = 0, units = 0, flags = 0;
  const misses: string[] = [];
  for (const e of exp.tests) {
    const n = norm(e.name);
    let i = r.tests.findIndex((t, k) => !used.has(k) && norm(t.name) === n);
    if (i < 0) i = r.tests.findIndex((t, k) => !used.has(k) && (norm(t.name).includes(n) || n.includes(norm(t.name))));
    if (i < 0) { misses.push(`${e.name}: missing`); continue; }
    used.add(i);
    const t = r.tests[i];
    if (num(t.value) === num(e.value)) values++; else misses.push(`${e.name}: value ${t.value}`);
    if (unitNorm(t.unit) === unitNorm(e.unit)) units++; else misses.push(`${e.name}: unit ${t.unit}`);
    if (t.flag === e.flag) flags++; else misses.push(`${e.name}: flag ${t.flag}`);
  }
  const extras = r.tests.filter((_, k) => !used.has(k)).map((t) => t.name);
  const meds = exp.medicines.filter((e) =>
    r.medicines.some((m) => m.name.toLowerCase().includes(e.name.toLowerCase()) && norm(m.dosage) === norm(e.dosage)),
  ).length;
  const mchc = r.tests.find((t) => norm(t.name) === "mchc")?.flag ?? "missing";
  const leaksName = /test patient/i.test(r.summary);
  return {
    values: `${values}/${exp.tests.length}`, units: `${units}/${exp.tests.length}`, flags: `${flags}/${exp.tests.length}`,
    extras, medicines: `${meds}/${exp.medicines.length}`, dateOk: r.reportDate === exp.reportDate, mchcFlag: mchc,
    leaksName, misses,
  };
}

// ---------- extraction: one streamed call per file ----------
const files = [
  { file: "lab-report.pdf", mediaType: "application/pdf", medical: true },
  { file: "lab-photo.jpg", mediaType: "image/jpeg", medical: true },
  { file: "invoice.pdf", mediaType: "application/pdf", medical: false },
];

async function main() {
  const expected: Expected = JSON.parse(await readFile(fx("lab-report.expected.json"), "utf8"));
  const settings = {
    report: `${reportModel().modelId} / effort ${reportProviderOptions().azure.reasoningEffort}`,
    chat: `${chatModel().modelId} / effort ${chatProviderOptions().azure.reasoningEffort}`,
    voice: `${voiceModel().modelId} / effort ${voiceProviderOptions().azure.reasoningEffort}`,
    embedding: embeddingModel().modelId,
  };
  console.log("settings:", settings);
  const out: any = { at: new Date().toISOString(), runs: RUNS, settings, warmup: {}, extraction: [], chat: [], voice: [], embedding: [] };

  // Warm up each deployment (TLS + connection) so timings below are steady-state.
  for (const [label, model, opts] of [
    ["report", reportModel(), reportProviderOptions()],
    ["chat", chatModel(), chatProviderOptions()],
  ] as const) {
    const t = performance.now();
    await generateText({ model, prompt: "Reply with ok.", providerOptions: opts as any });
    out.warmup[label] = ms(t);
  }
  await embed({ model: embeddingModel(), value: "warm up", providerOptions: embeddingProviderOptions });
  console.log("warm-up (ms):", out.warmup);

  let bestReport: ReportExtraction | null = null;
  for (let run = 1; run <= RUNS; run++) {
    for (const f of files) {
      if (!f.medical && run > 1) continue; // the invoice only needs to be rejected once
      const data = new Uint8Array(await readFile(fx(f.file)));
      const t = performance.now();
      try {
        const result = extractReport(data, f.mediaType);
        let firstRowMs = 0, tableDoneMs = 0;
        for await (const partial of result.partialOutputStream) {
          if (!firstRowMs && (partial?.tests?.length ?? 0) >= 2) firstRowMs = ms(t); // row 1 is complete once row 2 starts
          if (!tableDoneMs && partial?.medicines !== undefined) tableDoneMs = ms(t);
        }
        const report = await result.output;
        const usage = await result.usage;
        const row: any = {
          file: f.file, run, firstRowMs: firstRowMs || undefined, tableDoneMs: tableDoneMs || undefined, totalMs: ms(t),
          tokens: { in: usage.inputTokens, out: usage.outputTokens, reasoning: usage.outputTokenDetails?.reasoningTokens },
          isMedicalReport: report.isMedicalReport,
        };
        if (f.medical) {
          Object.assign(row, score(report, expected), {
            // The old app's failure: calling MCHC (or the red-cell results) normal. Naming it isn't required:
            // "several red-cell measurements are low" is correct. Read the saved summaries by hand too.
            summaryCallsRedCellsNormal: /(mchc|red[- ]cell|red blood cell)[^.;]*\b(normal|within)\b/i.test(report.summary),
            summary: report.summary,
          });
          if (!bestReport && row.values === "23/23" && row.flags === "23/23") bestReport = report;
        } else {
          row.rejected = !report.isMedicalReport;
          row.rejectReason = report.rejectReason;
        }
        out.extraction.push(row);
        console.log(
          `${f.file.padEnd(15)} run ${run}: first row ${row.firstRowMs ?? "-"} ms, table done ${row.tableDoneMs ?? "-"} ms, all done ${row.totalMs} ms` +
            (f.medical
              ? ` | values ${row.values} units ${row.units} flags ${row.flags} meds ${row.medicines} date ${row.dateOk ? "ok" : "WRONG"} MCHC=${row.mchcFlag} extras=${row.extras.length}${row.summaryCallsRedCellsNormal ? " SUMMARY-CALLS-RED-CELLS-NORMAL" : ""}${row.leaksName ? " LEAKS-NAME" : ""}${row.misses.length ? " | " + row.misses.join(", ") : ""}`
              : ` | rejected=${row.rejected}`),
        );
      } catch (e: any) {
        out.extraction.push({ file: f.file, run, error: e.message.slice(0, 300) });
        console.log(`${f.file.padEnd(15)} run ${run}: ERROR ${e.message.slice(0, 200)}`);
      }
    }
  }

  // ---------- chat + voice on luna, with the extracted report as context ----------
  if (!bestReport) {
    console.log("No fully correct extraction to use as chat context; skipping chat/voice.");
  } else {
    const context = reportToContext(bestReport);
    const system = (style: string) =>
      `You are Alephra, an assistant that explains the user's own medical report in plain language. Use only the report below. ${style} You do not diagnose or prescribe; suggest a doctor when it matters.\n\n<report>\n${context}\n</report>`;
    const abnormal: [string, RegExp][] = [
      ["Haemoglobin", /h(a)?emoglobin|\bhb\b(?!a1c)/i], ["PCV", /packed cell|\bpcv\b|haematocrit|hematocrit/i], ["MCV", /\bmcv\b/i],
      ["MCH", /\bmch\b/i], ["MCHC", /\bmchc\b/i], ["Eosinophils", /eosinophil/i], ["Fasting glucose", /glucose/i],
      ["HbA1c", /hba1c/i], ["Total cholesterol", /total cholesterol/i], ["Triglycerides", /triglyceride/i],
      ["HDL", /\bhdl\b/i], ["LDL", /\bldl\b/i], ["SGPT/ALT", /sgpt|\balt\b/i],
    ];
    const questions = [
      { q: "What is my HbA1c and what does it mean?", check: (a: string) => (a.includes("7.1") ? "mentions 7.1" : "MISSING 7.1") },
      {
        q: "Which values are outside the normal range?",
        check: (a: string) => {
          const missed = abnormal.filter(([, re]) => !re.test(a)).map(([n]) => n);
          return missed.length ? `missed ${missed.join(", ")}` : "all 13 abnormal values named";
        },
      },
      {
        q: "What medicines were prescribed?",
        check: (a: string) => {
          const missed = ["Metformin", "Atorvastatin", "Ferrous"].filter((m) => !a.includes(m));
          return missed.length ? `missed ${missed.join(", ")}` : "all 3 medicines";
        },
      },
    ];
    for (let run = 1; run <= RUNS; run++) {
      for (const { q, check } of questions) {
        const t = performance.now();
        let firstToken = 0, answer = "";
        const result = streamText({
          model: chatModel(), system: system("Be brief: under 150 words."), prompt: q, providerOptions: chatProviderOptions(),
        });
        for await (const chunk of result.textStream) {
          if (!firstToken && chunk.trim()) firstToken = ms(t);
          answer += chunk;
        }
        const row = { q, run, firstTokenMs: firstToken, totalMs: ms(t), words: answer.split(/\s+/).length, check: check(answer), answer };
        out.chat.push(row);
        console.log(`chat run ${run} "${q}": first token ${row.firstTokenMs} ms, done ${row.totalMs} ms, ${row.words} words, ${row.check}`);
      }
      // Voice: speech can start once the first sentence is complete.
      const vq = "Is my cholesterol high?";
      const t = performance.now();
      let firstToken = 0, firstSentence = 0, answer = "";
      const result = streamText({
        model: voiceModel(), system: system("Answer in two or three short spoken sentences, no lists or markdown."), prompt: vq,
        providerOptions: voiceProviderOptions(),
      });
      for await (const chunk of result.textStream) {
        if (!firstToken && chunk.trim()) firstToken = ms(t);
        answer += chunk;
        if (!firstSentence && /[.!?](\s|$)/.test(answer)) firstSentence = ms(t);
      }
      const vrow = { q: vq, run, firstTokenMs: firstToken, firstSentenceMs: firstSentence, totalMs: ms(t), mentions226: answer.includes("226"), answer };
      out.voice.push(vrow);
      console.log(`voice run ${run} "${vq}": first token ${firstToken} ms, first sentence ${firstSentence} ms, done ${vrow.totalMs} ms, mentions 226: ${vrow.mentions226}`);
    }
  }

  // ---------- embeddings: one question, as chat retrieval would send it ----------
  for (let run = 1; run <= 3; run++) {
    const t = performance.now();
    const { embedding } = await embed({ model: embeddingModel(), value: "Which values are outside the normal range?", providerOptions: embeddingProviderOptions });
    out.embedding.push({ run, ms: ms(t), dims: embedding.length });
  }
  console.log("embedding (ms):", out.embedding.map((e: any) => `${e.ms} (${e.dims}d)`).join(", "));

  await mkdir(path.join(root, "scripts/bench-results"), { recursive: true });
  const tag = process.env.BENCH_TAG ? `-${process.env.BENCH_TAG}` : "";
  const file = path.join(root, "scripts/bench-results", `azure-${out.at.slice(0, 10)}${tag}.json`);
  await writeFile(file, JSON.stringify(out, null, 2));
  console.log("wrote", path.relative(root, file));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
