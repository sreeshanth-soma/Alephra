// What chat and voice give the model: approach C2 from the chat benchmark (docs/benchmarks.md, step 3). The
// benchmark builds its C2 prompts with this module, so what was measured is what ships.
// Per question: one embedding call (the question plus the last two user turns), then
// - one line per report, so the model knows every report exists;
// - the full history of the tests the question is about, grouped by standard test name, with counts done by code;
// - every medicine prescribed;
// - in full: the two reports whose stored descriptor vectors match best, reports from months the question names, and
//   the latest lab report;
// - the report the user has open, last and labelled.
// Not in the benchmark (its patients have none): reports saved before step 2, "other" tests, dashboard entries.
import { cosineSimilarity, embedMany, type ModelMessage } from "ai";
import { embeddingModel, embeddingProviderOptions } from "./models";
import { reportToContext } from "./report-context";
import type { ReportExtraction } from "./report-schema";
import { STANDARD_TESTS, type StandardTestKey } from "./standard-tests";

/** What a report was read into at upload; summary comes from its own column. */
export type ReportData = Omit<ReportExtraction, "isMedicalReport" | "rejectReason">;

export type HealthReport = {
  /** Short and stable within one prompt ("r07"); the model only uses it to tell reports apart. */
  id: string;
  /** YYYY-MM-DD: the date on the report, else the upload date. */
  date: string;
  /** File name, shown for reports that weren't read in detail. */
  name: string;
  /** Null for reports saved before reports were read into tests (step 2): they have only their old text. */
  data: ReportData | null;
  /** Old reports only: the text extracted back then, used when the user has that report open. */
  oldText?: string;
  /** MedicalReport.descriptorEmbedding; null when missing. */
  vector: number[] | null;
};

/** A lab value the user typed on the dashboard (Lab model). */
export type ManualLab = { date: string; name: string; value: number; unit: string; min: number | null; max: number | null };
/** A vitals entry from the dashboard (Vital model). */
export type VitalReading = {
  date: string;
  heartRate: number;
  spo2: number;
  bpSystolic: number | null;
  bpDiastolic: number | null;
  weight: number | null;
  temperature: number | null;
};

export type Turn = { role: "user" | "assistant"; content: string };

export type ChatInput = {
  reports: HealthReport[];
  labs: ManualLab[];
  vitals: VitalReading[];
  selectedId?: string;
  /** Earlier turns of this conversation, oldest first. */
  history: Turn[];
  question: string;
  /** YYYY-MM-DD in the user's time zone. */
  today: string;
  /** Voice answers are spoken: short, no formatting, in the user's language. */
  voice?: { language: string };
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

const RULES = `You are Alephra's health assistant. You answer questions about the user's own medical records, given below.
- Use only these records. Quote values as printed, with the unit and the report date.
- The flags (LOW, HIGH, ABNORMAL) were decided when each report was read; use them rather than judging values yourself.
- If the records don't contain what was asked, say there is no record of it. Never guess or invent a value.
- For changes over time, list the values in date order.
- Be brief: a few sentences or a short list. Don't diagnose; when something is abnormal, suggest discussing it with a doctor.
- For scans and discharge summaries, give the findings and impression as printed, not only the summary.`;

const OLD_REPORTS_RULE =
  '- Reports marked "not read in detail" were saved before Alephra read reports into tests, so their values are missing here. If the answer could be in one of them, say so and suggest uploading it again, rather than saying there is no record. This includes questions about everything of a kind (all medicines, every result): answer from the other reports, then name the ones not read in detail that could add to it.';

const voiceRule = (language: string) =>
  `- Your answer is spoken aloud: two or three short sentences, no lists, symbols or formatting. Reply in ${language}.`;

// ---------- text forms ----------
const reportText = (r: HealthReport & { data: ReportData }) => `[${r.id}] ${reportToContext(r.data)}`;

function indexLine(r: HealthReport) {
  if (!r.data) return `[${r.id}] ${r.date} | ${r.name} | not read in detail`;
  const d = r.data;
  const what = d.tests.length
    ? (() => {
        const flagged = d.tests.filter((t) => t.flag !== "normal").map((t) => `${t.name} ${t.flag.toUpperCase()}`);
        return `${d.tests.length} tests; ${flagged.length ? `flagged: ${flagged.join(", ")}` : "all normal"}`;
      })()
    : d.medicines.length
      ? `medicines: ${d.medicines.map((m) => `${m.name} ${m.dosage}`).join(", ")}`
      : d.summary.split(". ")[0];
  return `[${r.id}] ${r.date} | ${d.reportType} | ${d.facility} | ${what}`;
}

const medicineTimeline = (reports: HealthReport[]) =>
  reports
    .flatMap((r) =>
      (r.data?.medicines ?? []).map(
        (m) => `${r.date}: ${[m.name, m.dosage, m.frequency, m.duration, m.instructions].filter(Boolean).join(", ")} (${r.data!.reportType}, ${r.data!.facility})`,
      ),
    )
    .join("\n") || "No medicines recorded.";

// ---------- test histories ----------
type TestGroup = {
  /** A standard key, or "other:<printed name>". */
  key: string;
  label: string;
  lines: string[];
  points: { date: string; value: string; unit: string; flag: string }[];
};

/** Every result of each test, oldest first. Standard names join a test across labs; "other" keeps the printed name. */
function testGroups(reports: HealthReport[]): TestGroup[] {
  const groups = new Map<string, TestGroup>();
  for (const r of reports) {
    for (const t of r.data?.tests ?? []) {
      const std = t.standardName && t.standardName !== "other" ? STANDARD_TESTS[t.standardName] : undefined;
      const key = std ? t.standardName : `other:${t.name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
      const label = std ? `${std.name} (${std.panel})` : t.section ? `${t.name} (${t.section})` : t.name;
      const g = groups.get(key) ?? { key, label, lines: [], points: [] };
      const asPrinted = std && t.name !== std.name ? `, printed as "${t.name}"` : "";
      g.lines.push(`${r.date}: ${t.value} ${t.unit} [${t.refRange}] ${t.flag.toUpperCase()} (${r.data!.facility}${asPrinted}, ${r.id})`);
      g.points.push({ date: r.date, value: t.value, unit: t.unit, flag: t.flag });
      groups.set(key, g);
    }
  }
  return [...groups.values()];
}

/** Counted by code, so the model never has to count lines: "13 results: 9 HIGH, 4 normal. First ...; latest ...". */
function historySummary(g: TestGroup) {
  const n = (flag: string) => g.points.filter((p) => p.flag === flag).length;
  const counts = ["high", "low", "abnormal", "unknown", "normal"].filter((f) => n(f)).map((f) => `${n(f)} ${f === "normal" ? f : f.toUpperCase()}`);
  const first = g.points[0], last = g.points.at(-1)!;
  const one = (p: TestGroup["points"][number]) => `${p.date} ${p.value} ${p.unit} ${p.flag.toUpperCase()}`;
  return `${g.points.length} result${g.points.length === 1 ? "" : "s"}: ${counts.join(", ")}. First ${one(first)}; latest ${one(last)}.`;
}

const history = (g: TestGroup) => `${g.label}: ${historySummary(g)}\n${g.lines.join("\n")}`;

// ---------- matching ----------
/** Vectors of the standard test labels: the same for every user, so embedded once per server process. */
const labelVectors = new Map<string, number[]>();

/** Embeds the search text, plus any standard labels not seen yet, in one call. */
async function embedQuery(text: string, groups: TestGroup[]) {
  const missing = groups.filter((g) => !g.key.startsWith("other:") && !labelVectors.has(g.key));
  const { embeddings } = await embedMany({
    model: embeddingModel(),
    values: [text, ...missing.map((g) => g.label)],
    providerOptions: embeddingProviderOptions,
  });
  missing.forEach((g, i) => labelVectors.set(g.key, embeddings[i + 1]));
  return embeddings[0];
}

/** For the benchmark: embeds the labels up front so per-question timings match a warm server. */
export async function warmLabelVectors(reports: HealthReport[]) {
  const missing = testGroups(reports).filter((g) => !g.key.startsWith("other:") && !labelVectors.has(g.key));
  for (let i = 0; i < missing.length; i += 128) {
    const batch = missing.slice(i, i + 128);
    const { embeddings } = await embedMany({ model: embeddingModel(), values: batch.map((g) => g.label), providerOptions: embeddingProviderOptions });
    batch.forEach((g, j) => labelVectors.set(g.key, embeddings[j]));
  }
}

function topK<T>(items: T[], vectors: number[][], query: number[], k: number) {
  return items
    .map((item, i) => ({ item, score: cosineSimilarity(vectors[i], query) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

const STOP = new Set(["test", "tests", "total", "serum", "blood", "level", "levels", "count", "ratio", "value", "with", "from", "report"]);
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP.has(w));

/** The tests a question is about: standard tests by embedding, "other" tests by a word they share with the question. */
function matchGroups(groups: TestGroup[], query: number[], text: string) {
  const standard = groups.filter((g) => labelVectors.has(g.key));
  const ranked = topK(standard, standard.map((g) => labelVectors.get(g.key)!), query, 12);
  const best = ranked[0]?.score ?? 0;
  const byVector = ranked.filter((g) => g.score >= best - 0.1).slice(0, 8).map((g) => g.item);
  const asked = new Set(words(text));
  const byWords = groups.filter((g) => g.key.startsWith("other:") && words(g.label).some((w) => asked.has(w))).slice(0, 4);
  return [...byVector, ...byWords];
}

const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Reports from months the question names ("March 2025", "2025-03", "14 September 2025"). */
function reportsForMentionedMonths<T extends { date: string }>(text: string, reports: T[]) {
  const months = new Set<string>();
  for (const m of text.toLowerCase().matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:\d{1,2},?\s+)?(20\d\d)\b/g)) {
    months.add(`${m[2]}-${String(MONTH_NAMES.indexOf(m[1]) + 1).padStart(2, "0")}`);
  }
  for (const m of text.matchAll(/\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(20\d\d)\b/gi)) {
    months.add(`${m[2]}-${String(MONTH_NAMES.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0")}`);
  }
  for (const m of text.matchAll(/\b(20\d\d)-(\d\d)\b/g)) months.add(`${m[1]}-${m[2]}`);
  return reports.filter((r) => months.has(r.date.slice(0, 7))).slice(0, 3);
}

// ---------- dashboard entries ----------
const MAX_LABS = 40;
const MAX_VITALS = 20;

function labLines(labs: ManualLab[]) {
  const shown = labs.slice(-MAX_LABS);
  const flag = (l: ManualLab) => (l.min !== null && l.value < l.min ? " LOW" : l.max !== null && l.value > l.max ? " HIGH" : l.min !== null || l.max !== null ? " NORMAL" : "");
  const range = (l: ManualLab) => (l.min !== null || l.max !== null ? ` [${l.min ?? ""}-${l.max ?? ""}]` : "");
  const head = `Lab values the user typed in on the dashboard (not from a report), oldest first${shown.length < labs.length ? ` (latest ${shown.length} of ${labs.length})` : ""}:`;
  return `${head}\n${shown.map((l) => `${l.date}: ${l.name} ${l.value} ${l.unit}${range(l)}${flag(l)}`).join("\n")}`;
}

function vitalLines(vitals: VitalReading[]) {
  const shown = vitals.slice(-MAX_VITALS);
  const one = (v: VitalReading) =>
    [
      `heart rate ${v.heartRate} bpm`,
      `SpO2 ${v.spo2}%`,
      v.bpSystolic !== null && v.bpDiastolic !== null ? `BP ${v.bpSystolic}/${v.bpDiastolic} mmHg` : "",
      v.weight !== null ? `weight ${v.weight} kg` : "",
      v.temperature !== null ? `temperature ${v.temperature} °C` : "",
    ].filter(Boolean).join(", ");
  const head = `Vitals the user typed in on the dashboard, oldest first${shown.length < vitals.length ? ` (latest ${shown.length} of ${vitals.length})` : ""}:`;
  return `${head}\n${shown.map((v) => `${v.date}: ${one(v)}`).join("\n")}`;
}

// ---------- the prompt ----------
export async function buildChatContext(input: ChatInput): Promise<{ system: string; messages: ModelMessage[] }> {
  const reports = [...input.reports].sort((a, b) => a.date.localeCompare(b.date));
  const read = reports.filter((r): r is HealthReport & { data: ReportData } => r.data !== null);
  const selected = input.selectedId ? reports.find((r) => r.id === input.selectedId) : undefined;
  const search = [...input.history.filter((m) => m.role === "user").slice(-2).map((m) => m.content), input.question].join("\n");

  const groups = testGroups(read);
  const query = await embedQuery(search, groups);
  const matched = matchGroups(groups, query, search);
  const withVectors = read.filter((r) => r.vector);
  const relevant = topK(withVectors, withVectors.map((r) => r.vector!), query, 2).map((x) => x.item);
  const latestLab = [...read].reverse().find((r) => r.data.tests.length);
  const full = new Map<string, HealthReport & { data: ReportData }>();
  for (const r of [...relevant, ...reportsForMentionedMonths(search, read), ...(latestLab && !selected ? [latestLab] : [])]) {
    if (r.id !== selected?.id) full.set(r.id, r);
  }

  const extra = [reports.length > read.length ? OLD_REPORTS_RULE : "", input.voice ? voiceRule(input.voice.language) : ""].filter(Boolean);
  const openReport = !selected
    ? ""
    : selected.data
      ? reportText(selected as HealthReport & { data: ReportData })
      : `[${selected.id}] ${selected.name}, ${selected.date}. Not read in detail; the text extracted when it was uploaded:\n${(selected.oldText ?? "").slice(0, 6000)}`;

  const system = [
    `${[RULES, ...extra].join("\n")}\nToday is ${longDate(input.today)}.`,
    `\n\nAll of the user's reports, one line each (${reports.length}, oldest first):\n${reports.map(indexLine).join("\n") || "No reports uploaded."}`,
    `\n\nFull history of the tests this question is about:\n${matched.map(history).join("\n\n")}`,
    `\n\nAll medicines prescribed, oldest first:\n${medicineTimeline(read)}`,
    full.size ? `\n\nReports most related to the question, in full:\n${[...full.values()].map(reportText).join("\n\n")}` : "",
    input.labs.length ? `\n\n${labLines(input.labs)}` : "",
    input.vitals.length ? `\n\n${vitalLines(input.vitals)}` : "",
    openReport ? `\n\nTHE REPORT THE USER HAS OPEN. When they say "this report", they mean this one:\n${openReport}` : "",
  ].join("");

  return { system, messages: [...input.history, { role: "user", content: input.question }] };
}
