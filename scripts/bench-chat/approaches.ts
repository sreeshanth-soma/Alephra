// The four ways of giving chat the user's records, compared in run.ts. Same model, settings and answer instructions;
// only the context differs. Anything that would be computed at upload in the app (chunk, test-name and report
// embeddings) is precomputed and cached; anything computed per question (embedding the question) is timed.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { cosineSimilarity, embed, embedMany, stepCountIs, tool, type ModelMessage, type PrepareStepFunction, type ToolSet } from "ai";
import { z } from "zod";
import { embeddingModel, embeddingProviderOptions } from "../../lib/ai/models";
import { reportToContext } from "../../lib/ai/report-context";
import { PANELS, TESTS } from "./catalog";
import type { BenchReport } from "./generate";
import { longDate } from "./questions";

export const TODAY = "2026-12-08";
/** Cp and Dp are C and D grouping tests by printed name, kept to measure what standard names are worth.
 *  C2 is C after the general fixes made when nothing passed the decision rule (see structured()). */
export const APPROACHES = ["A", "B", "C", "D", "Cp", "Dp", "C2"] as const;
export type ApproachId = (typeof APPROACHES)[number];

export const INSTRUCTIONS = `You are Alephra's health assistant. You answer questions about the user's own medical records, given below.
- Use only these records. Quote values as printed, with the unit and the report date.
- The flags (LOW, HIGH, ABNORMAL) were decided when each report was read; use them rather than judging values yourself.
- If the records don't contain what was asked, say there is no record of it. Never guess or invent a value.
- For changes over time, list the values in date order.
- Be brief: a few sentences or a short list. Don't diagnose; when something is abnormal, suggest discussing it with a doctor.
Today is ${longDate(TODAY)}.`;

export type Ask = {
  reports: BenchReport[];
  selected?: BenchReport;
  /** Earlier turns of this conversation (this approach's own answers). */
  history: { role: "user" | "assistant"; content: string }[];
  question: string;
  /** Changes per conversation so Azure's prompt cache can't carry over between questions. */
  nonce: string;
};

export type Prepared = {
  system: string;
  messages: ModelMessage[];
  tools?: ToolSet;
  stopWhen?: ReturnType<typeof stepCountIs>;
  prepareStep?: PrepareStepFunction;
};

// ---------- shared text forms ----------
/** A whole report, as chat would see it: the upload's compact form plus narrative findings. */
export const reportText = (r: BenchReport) =>
  `[${r.id}] ${reportToContext(r)}${r.notes ? `\nFindings as printed: ${r.notes}` : ""}`;

/** One line per report: what the model needs to know a report exists and roughly what it holds. */
export function indexLine(r: BenchReport) {
  const what = r.tests.length
    ? (() => {
        const flagged = r.tests.filter((t) => t.flag !== "normal").map((t) => `${t.name} ${t.flag.toUpperCase()}`);
        return `${r.tests.length} tests; ${flagged.length ? `flagged: ${flagged.join(", ")}` : "all normal"}`;
      })()
    : r.medicines.length
      ? `medicines: ${r.medicines.map((m) => `${m.name} ${m.dosage}`).join(", ")}`
      : r.summary.split(". ")[0];
  return `[${r.id}] ${r.reportDate} | ${r.reportType} | ${r.facility} | ${what}`;
}

const messagesFor = (ask: Ask): ModelMessage[] => [...ask.history, { role: "user", content: ask.question }];
/** `extra` rules go with the others, before the date line. */
const header = (ask: Ask, extra?: string) =>
  `(conversation ${ask.nonce})\n${extra ? INSTRUCTIONS.replace("\nToday is", `\n${extra}\nToday is`) : INSTRUCTIONS}`;
const selectedBlock = (ask: Ask) =>
  ask.selected ? `\n\nThe user has this report open, so "this report" means it:\n${reportText(ask.selected)}` : "";
/** What to search with: the question, plus the previous questions so "and before that?" still finds its topic. */
const searchText = (ask: Ask) =>
  [...ask.history.filter((m) => m.role === "user").slice(-2).map((m) => m.content), ask.question].join("\n");

// ---------- embeddings (cached on disk for the corpus, never for questions) ----------
const CACHE_DIR = path.join(__dirname, ".cache");
const CACHE_FILE = path.join(CACHE_DIR, "embeddings.json");
let cache: Record<string, number[]> | undefined;

async function loadCache() {
  if (cache) return cache;
  try {
    cache = JSON.parse(await readFile(CACHE_FILE, "utf8"));
  } catch {
    cache = {};
  }
  return cache!;
}

/** Embeds corpus texts once (in the app this happens at upload) and keeps them on disk. */
export async function embedCorpus(texts: string[]) {
  const c = await loadCache();
  const key = (t: string) => createHash("sha1").update(t).digest("hex");
  const missing = [...new Set(texts.filter((t) => !c[key(t)]))];
  for (let i = 0; i < missing.length; i += 128) {
    const batch = missing.slice(i, i + 128);
    const { embeddings } = await embedMany({ model: embeddingModel(), values: batch, providerOptions: embeddingProviderOptions });
    batch.forEach((t, j) => (c[key(t)] = embeddings[j]));
  }
  if (missing.length) {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(path.join(CACHE_DIR, ".gitignore"), "*\n");
    await writeFile(CACHE_FILE, JSON.stringify(c));
  }
  return texts.map((t) => c[key(t)]);
}

/** The per-question embedding call: always live, because the user waits for it. */
async function embedQuery(text: string) {
  const { embedding } = await embed({ model: embeddingModel(), value: text, providerOptions: embeddingProviderOptions });
  return embedding;
}

function topK<T>(items: T[], vectors: number[][], query: number[], k: number) {
  return items
    .map((item, i) => ({ item, score: cosineSimilarity(vectors[i], query) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

// ---------- per-history indexes (what upload would have stored) ----------
type Chunk = { report: BenchReport; text: string };
type TestGroup = { label: string; lines: string[]; points: { date: string; value: string; unit: string; flag: string }[] };
/** How C and D group results into a test's history. "standard": by a standard test name picked at upload from a
 *  fixed list (simulated with the catalog key). "printed": by the name as printed, which differs between labs. */
export type Grouping = "standard" | "printed";

export type Index = {
  chunks: Chunk[];
  chunkVectors: number[][];
  groups: Record<Grouping, TestGroup[]>;
  groupVectors: Record<Grouping, number[][]>;
  descriptors: number[][];
};

/** B's chunks: each report split on line boundaries (~1,200 characters), each chunk headed by its report's date. */
function chunk(r: BenchReport): Chunk[] {
  const lines = reportText(r).split("\n");
  const head = `Report ${r.reportDate}, ${r.reportType}, ${r.facility}`;
  const out: Chunk[] = [];
  let cur: string[] = [];
  for (const line of lines.slice(1)) {
    if (cur.join("\n").length + line.length > 1200 && cur.length) {
      out.push({ report: r, text: `${head}\n${cur.join("\n")}` });
      cur = [];
    }
    cur.push(line);
  }
  if (cur.length) out.push({ report: r, text: `${head}\n${cur.join("\n")}` });
  return out;
}

const panelOf = (key: string) => Object.values(PANELS).find((p) => (p.tests as readonly string[]).includes(key))?.label ?? "";

/** C and D's test histories: every result of a test, oldest first. */
function testGroups(reports: BenchReport[], grouping: Grouping): TestGroup[] {
  const groups = new Map<string, TestGroup>();
  for (const r of reports) {
    r.tests.forEach((t, i) => {
      const key = grouping === "standard" ? r.keys[i] : t.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      const label = grouping === "standard" ? `${TESTS[key].names[0]} (${panelOf(key)})` : `${t.name} (${t.section})`;
      const g = groups.get(key) ?? { label, lines: [], points: [] };
      const asPrinted = grouping === "standard" && t.name !== TESTS[key].names[0] ? `, printed as "${t.name}"` : "";
      g.lines.push(`${r.reportDate}: ${t.value} ${t.unit} [${t.refRange}] ${t.flag.toUpperCase()} (${r.facility}${asPrinted}, ${r.id})`);
      g.points.push({ date: r.reportDate, value: t.value, unit: t.unit, flag: t.flag });
      groups.set(key, g);
    });
  }
  return [...groups.values()];
}

const descriptor = (r: BenchReport) => `${r.reportType}, ${r.facility}, ${r.reportDate}. ${r.summary} ${r.notes.slice(0, 400)}`;

export async function buildIndex(reports: BenchReport[]): Promise<Index> {
  const chunks = reports.flatMap(chunk);
  const groups = { standard: testGroups(reports, "standard"), printed: testGroups(reports, "printed") };
  const [chunkVectors, standardVectors, printedVectors, descriptors] = await Promise.all([
    embedCorpus(chunks.map((c) => c.text)),
    embedCorpus(groups.standard.map((g) => g.label)),
    embedCorpus(groups.printed.map((g) => g.label)),
    embedCorpus(reports.map(descriptor)),
  ]);
  return { chunks, chunkVectors, groups, groupVectors: { standard: standardVectors, printed: printedVectors }, descriptors };
}

// ---------- C: structured lookup ----------
const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Reports from months the question names ("March 2025", "2025-03", "14 September 2025"). */
function reportsForMentionedMonths(text: string, reports: BenchReport[]) {
  const months = new Set<string>();
  for (const m of text.toLowerCase().matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:\d{1,2},?\s+)?(20\d\d)\b/g)) {
    months.add(`${m[2]}-${String(MONTH_NAMES.indexOf(m[1]) + 1).padStart(2, "0")}`);
  }
  for (const m of text.matchAll(/\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20\d\d)\b/gi)) {
    months.add(`${m[2]}-${String(MONTH_NAMES.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0")}`);
  }
  for (const m of text.matchAll(/\b(20\d\d)-(\d\d)\b/g)) months.add(`${m[1]}-${m[2]}`);
  return reports.filter((r) => months.has(r.reportDate.slice(0, 7))).slice(0, 3);
}

function matchGroups(index: Index, query: number[], grouping: Grouping) {
  const ranked = topK(index.groups[grouping], index.groupVectors[grouping], query, 12);
  const best = ranked[0]?.score ?? 0;
  return ranked.filter((g) => g.score >= best - 0.1).slice(0, 8).map((g) => g.item);
}

const medicineTimeline = (reports: BenchReport[]) =>
  reports
    .flatMap((r) => r.medicines.map((m) => `${r.reportDate}: ${[m.name, m.dosage, m.frequency, m.duration, m.instructions].filter(Boolean).join(", ")} (${r.reportType}, ${r.facility})`))
    .join("\n") || "No medicines recorded.";

/** Counted by code, so the model never has to count lines: "13 results: 9 HIGH, 4 normal. First ...; latest ...". */
function historySummary(g: TestGroup) {
  const n = (flag: string) => g.points.filter((p) => p.flag === flag).length;
  const counts = ["high", "low", "abnormal", "normal"].filter((f) => n(f)).map((f) => `${n(f)} ${f === "normal" ? f : f.toUpperCase()}`);
  const first = g.points[0], last = g.points.at(-1)!;
  const one = (p: TestGroup["points"][number]) => `${p.date} ${p.value} ${p.unit} ${p.flag.toUpperCase()}`;
  return `${g.points.length} result${g.points.length === 1 ? "" : "s"}: ${counts.join(", ")}. First ${one(first)}; latest ${one(last)}.`;
}

/** Fixes in C2 (general, from the failure types in the first patient-2 run; checked on patient 1 first):
 *  1. each test history starts with counts and first/latest computed by code (models miscounted flagged lines);
 *  2. the open report goes last, labelled, and the latest report isn't added in full beside it (it was mistaken for it);
 *  3. scans and discharge summaries are answered from the printed findings, not only the plain-language summary. */
async function structured(ask: Ask, index: Index, grouping: Grouping, tuned = false): Promise<Prepared> {
  const query = await embedQuery(searchText(ask));
  const groups = matchGroups(index, query, grouping);
  const relevant = topK(ask.reports, index.descriptors, query, 2).map((x) => x.item);
  const latestLab = [...ask.reports].reverse().find((r) => r.tests.length);
  const addLatest = latestLab && !(tuned && ask.selected);
  const full = new Map<string, BenchReport>();
  for (const r of [...relevant, ...reportsForMentionedMonths(searchText(ask), ask.reports), ...(addLatest ? [latestLab] : [])]) {
    if (r.id !== ask.selected?.id) full.set(r.id, r);
  }
  const history = (g: TestGroup) => `${g.label}${tuned ? `: ${historySummary(g)}` : ""}\n${g.lines.join("\n")}`;
  const system = [
    tuned ? header(ask, "- For scans and discharge summaries, give the findings and impression as printed, not only the summary.") : header(ask) + selectedBlock(ask),
    `\n\nAll of the user's reports, one line each (${ask.reports.length}, oldest first):\n${ask.reports.map(indexLine).join("\n")}`,
    `\n\nFull history of the tests this question is about:\n${groups.map(history).join("\n\n")}`,
    `\n\nAll medicines prescribed, oldest first:\n${medicineTimeline(ask.reports)}`,
    full.size || !tuned ? `\n\nReports most related to the question, in full:\n${[...full.values()].map(reportText).join("\n\n")}` : "",
    tuned && ask.selected ? `\n\nTHE REPORT THE USER HAS OPEN. When they say "this report", they mean this one:\n${reportText(ask.selected)}` : "",
  ].join("");
  return { system, messages: messagesFor(ask) };
}

// ---------- the approaches ----------
export async function prepare(id: ApproachId, ask: Ask, index: Index): Promise<Prepared> {
  switch (id) {
    case "A": {
      // Everything, newest first.
      const all = [...ask.reports].reverse().map(reportText).join("\n\n");
      return { system: `${header(ask)}${selectedBlock(ask)}\n\nAll of the user's reports, newest first:\n${all}`, messages: messagesFor(ask) };
    }
    case "B": {
      // Classic vector search, done properly: this user's chunks only, dated, the question (plus context) as the query.
      const query = await embedQuery(searchText(ask));
      const hits = topK(index.chunks, index.chunkVectors, query, 8)
        .map((x) => x.item)
        .sort((a, b) => a.report.reportDate.localeCompare(b.report.reportDate));
      return {
        system: `${header(ask)}${selectedBlock(ask)}\n\nExcerpts from the user's reports that best match the question:\n${hits.map((h) => h.text).join("\n\n")}`,
        messages: messagesFor(ask),
      };
    }
    case "C":
      return structured(ask, index, "standard");
    case "Cp":
      return structured(ask, index, "printed");
    case "C2":
      return structured(ask, index, "standard", true);
    case "D":
      return withTools(ask, index, "standard");
    case "Dp":
      return withTools(ask, index, "printed");
  }
}

// ---------- D: the model looks things up itself ----------
const MAX_STEPS = 5;
function withTools(ask: Ask, index: Index, grouping: Grouping): Prepared {
  const byId = new Map(ask.reports.map((r) => [r.id, r]));
  const tools = {
    list_reports: tool({
      description: "List all of the user's reports, one line each: id, date, type, facility and flagged results or medicines.",
      inputSchema: z.object({}),
      execute: async () => ask.reports.map(indexLine).join("\n"),
    }),
    get_report: tool({
      description: "Get one report in full by its id (from list_reports).",
      inputSchema: z.object({ id: z.string() }),
      execute: async ({ id }) => (byId.get(id) ? reportText(byId.get(id)!) : `No report with id ${id}.`),
    }),
    get_test_history: tool({
      description: "Every result of a test across all reports, oldest first. Name the test the way the user did (e.g. 'haemoglobin', 'sugar', 'kidney').",
      inputSchema: z.object({ test: z.string() }),
      execute: async ({ test }) => {
        const groups = matchGroups(index, await embedQuery(test), grouping);
        return groups.map((g) => `${g.label}\n${g.lines.join("\n")}`).join("\n\n") || "No matching test.";
      },
    }),
    get_medicines: tool({
      description: "Every medicine prescribed, oldest first, with dose, frequency, duration and the prescription date.",
      inputSchema: z.object({}),
      execute: async () => medicineTimeline(ask.reports),
    }),
    search_reports: tool({
      description: "Find the reports most related to a topic (e.g. 'ultrasound', 'hospital discharge') and return them in full.",
      inputSchema: z.object({ query: z.string() }),
      execute: async ({ query }) => topK(ask.reports, index.descriptors, await embedQuery(query), 3).map((x) => reportText(x.item)).join("\n\n"),
    }),
  };
  const span = ask.reports.length ? `${ask.reports.length} reports from ${ask.reports[0].reportDate} to ${ask.reports.at(-1)!.reportDate}` : "no reports";
  return {
    system: `${header(ask)}\nThe user has ${span}. Look up what you need with the tools before answering.${selectedBlock(ask)}`,
    messages: messagesFor(ask),
    tools,
    stopWhen: stepCountIs(MAX_STEPS),
    // The last step may not call tools, so the user always gets an answer (in the P1 pilot Dp once spent all
    // five steps on look-ups and answered nothing).
    prepareStep: ({ stepNumber }) => (stepNumber === MAX_STEPS - 1 ? { toolChoice: "none" } : undefined),
  };
}
