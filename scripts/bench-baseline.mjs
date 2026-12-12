// One-off baseline: times the CURRENT Gemini routes on the synthetic fixtures,
// so the Azure version can be compared on the same inputs.
// The routes it times were removed in step 3 and 5; run it on commit 1dabf63 or earlier to repeat the baseline.
// Usage: start `npm run dev`, then `node scripts/bench-baseline.mjs [baseUrl]`
// Writes scripts/bench-results/baseline.json
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const base = process.argv[2] || "http://localhost:3000";
const fx = (f) => path.join(here, "fixtures", f);

const expected = JSON.parse(await readFile(fx("lab-report.expected.json"), "utf8"));

async function dataUrl(file, mime) {
  const buf = await readFile(fx(file));
  return `data:${mime};base64,${buf.toString("base64")}`;
}

async function timed(label, url, body) {
  const t0 = performance.now();
  const res = await fetch(base + url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const ms = Math.round(performance.now() - t0);
  let json = null;
  try { json = await res.json(); } catch {}
  console.log(`${label.padEnd(34)} ${String(res.status).padEnd(4)} ${ms} ms`);
  return { label, status: res.status, ms, json };
}

// Share of expected values that appear verbatim in the transcribed text.
function valueRecall(text) {
  const t = (text || "").replace(/,/g, "");
  const hits = expected.tests.filter((x) => t.includes(x.value));
  return { found: hits.length, total: expected.tests.length };
}

const results = { base, at: new Date().toISOString(), uploads: [], chat: [], voice: [] };

for (const [file, mime] of [["lab-report.pdf", "application/pdf"], ["lab-photo.jpg", "image/jpeg"], ["invoice.pdf", "application/pdf"]]) {
  const base64 = await dataUrl(file, mime);
  const steps = [];
  const extract = await timed(`${file}: extractreportgemini`, "/api/extractreportgemini", { base64 });
  steps.push(extract);
  let text = extract.json?.text || "";
  if (extract.status === 200 && text) {
    // The browser runs these one after another today (components/ReportComponent.tsx).
    steps.push(await timed(`${file}: summarize-report`, "/api/summarize-report", { reportText: text }));
    steps.push(await timed(`${file}: extract-medicines`, "/api/extract-medicines", { reportText: text }));
  }
  const totalMs = steps.reduce((s, x) => s + x.ms, 0);
  const recall = file === "invoice.pdf" ? null : valueRecall(text);
  const meds = steps[2]?.json?.medicines?.map((m) => m.name) ?? null;
  console.log(`  total ${totalMs} ms` + (recall ? `, values found ${recall.found}/${recall.total}` : "") + (meds ? `, medicines: ${meds.join(", ")}` : ""));
  results.uploads.push({ file, totalMs, recall, medicines: meds, rejected: file === "invoice.pdf" ? extract.status === 400 : undefined, steps: steps.map(({ label, status, ms }) => ({ label, status, ms })), text });
}

const reportData = results.uploads[0]?.text || "";
const questions = [
  "What is my HbA1c and what does it mean?",
  "Which values are outside the normal range?",
  "What medicines were prescribed?",
];
for (const q of questions) {
  const r = await timed(`chat: ${q.slice(0, 26)}`, "/api/medichatgemini", {
    messages: [{ role: "user", content: q }],
    data: { reportData },
  });
  results.chat.push({ q, status: r.status, ms: r.ms, timings: r.json?.timings, answer: r.json?.text });
}

const v = await timed("voice: Is my cholesterol high?", "/api/voice/gemini-chat", {
  message: "Is my cholesterol high?",
  language: "en-IN",
  reportData,
});
results.voice.push({ status: v.status, ms: v.ms, timings: v.json?.timings, answer: v.json?.response });

await mkdir(path.join(here, "bench-results"), { recursive: true });
await writeFile(path.join(here, "bench-results", "baseline.json"), JSON.stringify(results, null, 2));
console.log("\nSaved scripts/bench-results/baseline.json");
