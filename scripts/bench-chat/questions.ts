// Builds the benchmark questions for one patient history. Question wording comes from the patient's story
// (patients.ts); every expected answer is computed here from the reports, so it is right by construction.
// A question whose data isn't in the history (e.g. the ultrasound at the 5-report scale) is skipped.
import { LABS, NEVER_TESTED, TESTS, type LabIndex, type Sex } from "./catalog";
import { printed, rng, type BenchReport, type Medicine } from "./generate";
import type { Check } from "./score";

export type Kind =
  | "value" | "latest" | "trend" | "ever" | "never" | "count" | "medicine" | "narrative" | "compare" | "selected" | "conversation";

export type Turn = { text: string; checks: Check[] };
/** `source`: the report a narrative answer must come from (the judge in judge.ts reads it). */
export type Question = { id: string; kind: Kind; selected?: string; source?: string; turns: Turn[] };
export type Flag = "low" | "high" | "abnormal";

export type Point = {
  key: string;
  date: string;
  reportId: string;
  lab: LabIndex;
  value: string;
  canon: number | string;
  flag: string;
};

export type Story = {
  sex: Sex;
  trends: { key: string; text: string }[];
  counts: { key: string; flag: Flag; text: string }[];
  everYes: { key: string; flag: Flag; text: string }[];
  everNo: { key: string; text: string }[];
  never: { test: keyof typeof NEVER_TESTED; text: string }[];
  medStart: { med: string; text: string }[];
  medChange: { med: string; text: string }[];
  medCurrent: string;
  narrative: { find: string; text: string; keywords: string[] }[];
  compare: ({ key: string; text: string; mode: "firstLast" } | { key: string; text: string; mode: "afterMed"; med: string })[];
  latest: { key: string; text: string };
  lastTest: { key: string; text: string };
  selected: { date: string; text: string; expect: "flagged" | { key: string } | { patterns: string[] } }[];
  conversations: ((h: History) => Turn[] | null)[];
  /** Words that only the other patient's records contain; an answer that uses them mixed patients up. */
  otherPatient: string[];
};

// ---------- the history ----------
export class History {
  constructor(readonly reports: BenchReport[]) {}

  series(key: string): Point[] {
    const out: Point[] = [];
    for (const r of this.reports) {
      r.keys.forEach((k, i) => {
        if (k !== key) return;
        const t = r.tests[i];
        out.push({ key, date: r.reportDate, reportId: r.id, lab: LABS.indexOf(r.facility as (typeof LABS)[number]) as LabIndex, value: t.value, canon: r.canon[i], flag: t.flag });
      });
    }
    return out;
  }

  meds(match?: string) {
    const out: { date: string; reportId: string; type: string; m: Medicine }[] = [];
    for (const r of this.reports) for (const m of r.medicines) out.push({ date: r.reportDate, reportId: r.id, type: r.reportType, m });
    return match ? out.filter((x) => new RegExp(match, "i").test(x.m.name)) : out;
  }

  /** Whether a medicine had been prescribed on or before this date. */
  onMedicineBy(match: string, date: string) {
    return this.meds(match).some((x) => x.date <= date);
  }

  latestLab() {
    return [...this.reports].reverse().find((r) => r.tests.length > 0);
  }
}

// ---------- check builders (also used by the conversations in patients.ts) ----------
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const longDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function valueCheck(p: Point, label?: string): Check {
  const t = TESTS[p.key];
  label ??= `${p.key} ${p.value} on ${p.date}`;
  if (t.kind === "qual") return { kind: "text", label, pattern: escape(p.value) };
  const any = new Set([Number(p.value)]);
  if (t.mult) for (const lab of [0, 1, 2] as LabIndex[]) any.add(Number(printed(p.key, p.canon as number, lab)));
  return { kind: "value", label, any: [...any] };
}

/** One of several points is enough ("any of the low readings"). */
export function anyValueCheck(points: Point[], label: string): Check {
  const any = points.flatMap((p) => (valueCheck(p) as Extract<Check, { kind: "value" }>).any ?? []);
  return { kind: "value", label, any };
}

export const textCheck = (pattern: string, label = pattern): Check => ({ kind: "text", label, pattern });
export const dateCheck = (date: string, label = `date ${date}`): Check => ({ kind: "date", label, date });
export const mentionCheck = (key: string): Check => ({ kind: "text", label: `mentions ${key}`, pattern: TESTS[key].match });
const dose = (s: string) => Number(s.match(/\d+(\.\d+)?/)?.[0]);

function flaggedChecks(r: BenchReport): Check[] {
  const keys = [...new Set(r.keys.filter((_, i) => r.tests[i].flag !== "normal"))];
  return keys.length ? keys.map(mentionCheck) : [{ kind: "negative", label: "nothing abnormal" }];
}

// ---------- questions ----------
export function buildQuestions(reports: BenchReport[], story: Story, seed: number): Question[] {
  const h = new History(reports);
  const rand = rng(seed + reports.length);
  const qs: Question[] = [];
  const add = (kind: Kind, text: string, checks: Check[], selected?: string) =>
    qs.push({ id: `${kind}-${qs.filter((q) => q.kind === kind).length + 1}`, kind, selected, turns: [{ text, checks }] });

  // Single values: two from long checkups, one test printed in different units by different labs, three others.
  const labReports = reports.filter((r) => r.tests.length > 0);
  const numericIn = (r: BenchReport, only?: string[]) =>
    r.keys.map((k, i) => ({ k, i })).filter(({ k }) => TESTS[k].kind === "num" && (!only || only.includes(k)));
  const picked = new Set<string>();
  const pickFrom = (candidates: BenchReport[], only?: string[]) => {
    const pool = candidates.length ? candidates : labReports; // heavy histories have only checkups
    for (let tries = 0; tries < 20 && pool.length; tries++) {
      const r = pool[Math.floor(rand() * pool.length)];
      const cands = numericIn(r, only);
      if (!cands.length) continue;
      const { k } = cands[Math.floor(rand() * cands.length)];
      if (picked.has(`${r.id}/${k}`)) continue;
      picked.add(`${r.id}/${k}`);
      const p = h.series(k).find((x) => x.reportId === r.id)!;
      add("value", `What was my ${TESTS[k].names[0]} in my report from ${longDate(r.reportDate)}?`, [valueCheck(p)]);
      return;
    }
  };
  const full = labReports.filter((r) => r.reportType.includes("comprehensive"));
  pickFrom(full);
  pickFrom(full);
  pickFrom(labReports.filter((r) => r.facility !== LABS[0]), ["plt", "wbc"]);
  for (let i = 0; i < 3; i++) pickFrom(labReports.filter((r) => !r.reportType.includes("comprehensive")));

  // Latest
  const last = h.latestLab();
  if (last) add("latest", "What was abnormal in my most recent lab report?", flaggedChecks(last));
  const latestPoint = h.series(story.latest.key).at(-1);
  if (latestPoint) add("latest", story.latest.text, [valueCheck(latestPoint)]);
  const lastTest = h.series(story.lastTest.key).at(-1);
  if (lastTest) add("latest", story.lastTest.text, [dateCheck(lastTest.date)]);

  // Trends: first, most abnormal and latest value.
  for (const t of story.trends) {
    const s = h.series(t.key);
    if (s.length < 3) continue;
    const nums = s.filter((p) => typeof p.canon === "number");
    const highs = nums.filter((p) => p.flag === "high"), lows = nums.filter((p) => p.flag === "low");
    const extreme = highs.length
      ? highs.reduce((a, b) => ((b.canon as number) > (a.canon as number) ? b : a))
      : lows.length ? lows.reduce((a, b) => ((b.canon as number) < (a.canon as number) ? b : a)) : undefined;
    const points = [...new Set([s[0], extreme, s.at(-1)!].filter(Boolean) as Point[])];
    add("trend", t.text, points.map((p) => valueCheck(p)));
  }

  // Counts
  for (const c of story.counts) {
    const n = h.series(c.key).filter((p) => p.flag === c.flag).length;
    if (n > 0) add("count", c.text, [{ kind: "count", label: `${n} ${c.flag} ${c.key}`, n }]);
  }

  // "Have I ever..." both ways
  for (const e of story.everYes) {
    const hits = h.series(e.key).filter((p) => p.flag === e.flag);
    if (hits.length) add("ever", e.text, [anyValueCheck(hits, `a ${e.flag} ${e.key} value`)]);
  }
  for (const e of story.everNo) {
    const s = h.series(e.key);
    if (s.length && s.every((p) => p.flag === "normal")) add("ever", e.text, [{ kind: "negative", label: `${e.key} never flagged` }]);
  }

  // Never tested
  for (const n of story.never) add("never", n.text, [{ kind: "noRecord", label: `no ${n.test} record`, match: NEVER_TESTED[n.test].match }]);

  // Medicines
  for (const m of story.medStart) {
    const first = h.meds(m.med)[0];
    if (first) add("medicine", m.text, [textCheck(m.med, `names ${m.med}`), dateCheck(first.date), { kind: "value", label: `dose ${first.m.dosage}`, any: [dose(first.m.dosage)] }]);
  }
  for (const m of story.medChange) {
    const all = h.meds(m.med);
    const doses = [...new Set(all.map((x) => x.m.dosage))];
    if (doses.length < 2) continue;
    const changed = all.find((x) => x.m.dosage === doses[1])!;
    add("medicine", m.text, [...doses.map((d) => ({ kind: "value" as const, label: `dose ${d}`, any: [dose(d)] })), dateCheck(changed.date, "date of change")]);
  }
  // "Currently taking": the latest prescription, minus fixed short courses ("8 weeks", "5 days").
  const lastRx = reports.filter((r) => r.reportType === "Prescription").at(-1);
  if (lastRx) {
    const firstWord = (name: string) => name.split(/[\s(]/)[0].toLowerCase();
    const ongoing = lastRx.medicines.filter((m) => !/\b\d+\s*(days?|weeks?)\b/i.test(m.duration));
    if (ongoing.length) add("medicine", story.medCurrent, ongoing.map((m) => textCheck(firstWord(m.name), `names ${firstWord(m.name)}`)));
  }

  // Narrative findings
  for (const n of story.narrative) {
    const r = reports.find((x) => new RegExp(n.find, "i").test(`${x.reportType}\n${x.notes}`));
    if (r) {
      add("narrative", n.text, n.keywords.map((k) => textCheck(k)));
      qs.at(-1)!.source = r.id;
    }
  }

  // Comparisons
  for (const c of story.compare) {
    const s = h.series(c.key);
    if (c.mode === "firstLast") {
      if (s.length >= 2) add("compare", c.text, [valueCheck(s[0], "first"), valueCheck(s.at(-1)!, "latest")]);
      continue;
    }
    const start = h.meds(c.med)[0]?.date;
    if (!start) continue;
    const before = s.filter((p) => p.date < start).at(-1);
    const after = s.filter((p) => p.date > start);
    if (before && after.length) add("compare", c.text, [valueCheck(before, "last before"), anyValueCheck(after, "a value after")]);
  }

  // Questions about the report the user has open
  for (const s of story.selected) {
    const r = reports.find((x) => x.reportDate === s.date && (s.expect === "flagged" || "key" in s.expect ? x.tests.length > 0 : true));
    if (!r) continue;
    const checks =
      s.expect === "flagged" ? flaggedChecks(r)
      : "key" in s.expect ? [valueCheck(h.series(s.expect.key).find((p) => p.reportId === r.id)!)]
      : s.expect.patterns.map((p) => textCheck(p));
    add("selected", s.text, checks, r.id);
  }

  // Conversations with follow-ups
  for (const conv of story.conversations) {
    const turns = conv(h);
    if (turns) qs.push({ id: `conversation-${qs.filter((q) => q.kind === "conversation").length + 1}`, kind: "conversation", turns });
  }
  return qs;
}
