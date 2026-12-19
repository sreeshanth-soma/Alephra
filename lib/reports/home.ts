// Home's computed words and counts: the sentence about the newest lab report, and how many latest results are in
// range. Pure functions over loaded records, so they run on the server and in check scripts alike.
import type { Prescription, TestHistory } from "./results";
import { isOngoing, type PrescribedMedicine } from "./medicines";
import type { ReportListItem } from "./records";
import type { SystemGroup } from "./systems";
import { isOutOfRange, lowerFirst } from "./format";
import { seriesOf, streak } from "./series";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "January 2023". */
export const monthYearLong = (day: string) => `${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;

/** A test's name at the start of a sentence: "Creatinine (serum)" reads as "Creatinine". */
export const plainName = (name: string) => name.replace(/\s*\(.*?\)\s*/g, " ").trim();

/** How few changes in a row, all one way, make a trend worth a sentence: 4 rises means 5 results. */
export const TREND_MIN = 4;

export type Trend = { test: TestHistory; dir: "up" | "down"; count: number; since: string; from: string; to: string; unit: string };

/**
 * A test that went up (or down) at each of its last TREND_MIN or more results, all printed in one unit: "Creatinine
 * has gone up at every test since January 2023, from 0.92 to 1.41 mg/dL". Null otherwise.
 */
export function trendOf(test: TestHistory): Trend | null {
  const series = seriesOf(test.points);
  const run = series && streak(series);
  if (!series || !run || run.dir === "same" || run.count < TREND_MIN) return null;
  const points = series.points.slice(-(run.count + 1));
  // Every result in the run is the test's own latest results, in the unit it was printed in: none skipped as text,
  // none converted.
  const latest = test.points.slice(-points.length);
  if (points.some((p) => p.converted) || points.some((p, i) => p.date !== latest[i].date || p.value !== latest[i].value)) return null;
  return { test, dir: run.dir, count: run.count, since: points[0].date, from: points[0].value, to: points.at(-1)!.value, unit: series.unit };
}

export type NewestReport = { report: ReportListItem; out: number; trend: Trend | null };

/**
 * The newest lab report, how many of its results are outside range, and the one test in it with a trend: a test
 * outside range first, then the longest run, then the catalogue's order.
 */
export function newestLabReport(reports: ReportListItem[], tests: TestHistory[]): NewestReport | null {
  // Reports come newest first.
  const report = reports.find((r) => r.read && r.kind === "lab" && r.testCount > 0);
  if (!report) return null;
  const trends = tests
    .filter((t) => t.points.at(-1)!.reportId === report.id)
    .map(trendOf)
    .filter((t): t is Trend => t !== null)
    .sort((a, b) => Number(isOutOfRange(b.test.points.at(-1)!.flag)) - Number(isOutOfRange(a.test.points.at(-1)!.flag)) || b.count - a.count);
  return { report, out: report.outOfRange, trend: trends[0] ?? null };
}

/**
 * A report's title mid-sentence, as a kind of report: "kidney function and urine report", "lipid profile". A title
 * that lists panels and "3 more" reads as "lab report".
 */
export function reportInSentence(title: string) {
  if (/ and \d+ more$/.test(title)) return "lab report";
  const t = lowerFirst(title);
  return /\b(test|tests|report|profile|panel|count|screen|study|studies)$/i.test(t) ? t : `${t} report`;
}

export type Counts = { tests: number; ranged: number; inRange: number; out: number; old: number; noRange: number };

/** The latest result of each test, counted: in range, outside range now, outside range over a year ago, no range. */
export function countLatest(groups: SystemGroup[]): Counts {
  const c = { tests: 0, ranged: 0, inRange: 0, out: 0, old: 0, noRange: 0 };
  for (const g of groups) {
    c.tests += g.tests.length;
    c.ranged += g.ranged;
    c.inRange += g.inRange;
    c.out += g.out;
    c.old += g.old;
  }
  c.noRange = c.tests - c.ranged;
  return c;
}

export type PrescriptionNews = {
  report: ReportListItem;
  /** The medicines on it, as printed. */
  count: number;
  /** Medicines the report before it with medicines didn't list. */
  added: PrescribedMedicine[];
  /** Medicines both list, at a different dose. */
  changed: { name: string; from: string; to: string }[];
  /** No earlier report listed medicines. */
  first: boolean;
};

const medKey = (m: PrescribedMedicine) => m.name.trim().toLowerCase();

/**
 * When the newest report is a prescription: what it adds and which doses it changes, against the report before it
 * that listed medicines. It never says a medicine was stopped: a prescription from another doctor, for another
 * problem, leaves out medicines nobody stopped.
 */
export function newestPrescription(reports: ReportListItem[], prescriptions: Prescription[]): PrescriptionNews | null {
  // Reports come newest first; prescriptions oldest first.
  const report = reports[0];
  if (!report?.read || report.kind !== "prescription") return null;
  const i = prescriptions.findIndex((p) => p.id === report.id);
  if (i < 0) return null;
  const now = prescriptions[i].medicines, before = i > 0 ? prescriptions[i - 1].medicines : null;
  const earlier = new Map((before ?? []).map((m) => [medKey(m), m]));
  const added = before ? now.filter((m) => !earlier.has(medKey(m))) : [];
  const changed = before
    ? now.flatMap((m) => {
        const was = earlier.get(medKey(m));
        return was && was.dosage.trim() && m.dosage.trim() && was.dosage.trim().toLowerCase() !== m.dosage.trim().toLowerCase()
          ? [{ name: m.name.trim(), from: was.dosage.trim(), to: m.dosage.trim() }]
          : [];
      })
    : [];
  return { report, count: now.length, added, changed, first: !before };
}

/** "Vitamin D3 60000 IU, once weekly for 8 weeks". */
export function medicineWords(m: PrescribedMedicine) {
  const how = [m.frequency.trim() && lowerFirst(m.frequency.trim()), m.duration.trim() && !isOngoing(m.duration) && `for ${m.duration.trim().toLowerCase()}`]
    .filter(Boolean)
    .join(" ");
  return [m.name.trim(), m.dosage.trim()].filter(Boolean).join(" ") + (how ? `, ${how}` : "");
}
