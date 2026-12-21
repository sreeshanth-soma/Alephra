// Every result of every test, across a user's reports and the values they typed in, for the Results pages and
// Overview. Read-only, on the server.
import "server-only";
import { cache } from "react";
import prisma from "@/lib/prisma";
import { readReportData } from "@/lib/ai/health-records";
import { STANDARD_TESTS, testKey, type StandardTestKey } from "@/lib/ai/standard-tests";
import { reportKind, reportTitle, resultSlug, type Flag, type ReportKind } from "./format";
import { medicineSpans, type MedicineSpan, type PrescribedMedicine } from "./medicines";
import { reportRows } from "./records";
import { ENTERED_PANEL, OTHER_PANEL } from "./systems";

export type ResultPoint = {
  /** YYYY-MM-DD: the report's printed date, or the day it was saved when none was printed. */
  date: string;
  dateIsPrinted: boolean;
  /** As printed. */
  value: string;
  unit: string;
  refRange: string;
  flag: Flag;
  /** The test's name as this lab printed it. */
  printedName: string;
  /** The lab or clinic, or "Entered by you". */
  source: string;
  /** Results from a report link to it. */
  reportId?: string;
  reportTitle?: string;
  /** Values the user typed in (Lab model) can be deleted. */
  enteredId?: string;
};

export type TestHistory = {
  /** In the URL: the standard key ("creatinine"), "other-<printed name>" or "entered-<typed name>". */
  slug: string;
  name: string;
  panel: string;
  /** Oldest first. */
  points: ResultPoint[];
  entered: boolean;
};

export { OTHER_PANEL, ENTERED_PANEL };

const day = (d: Date) => d.toISOString().slice(0, 10);
const STANDARD_ORDER = new Map(Object.keys(STANDARD_TESTS).map((k, i) => [k, i]));
const PANEL_ORDER = [...new Set(Object.values(STANDARD_TESTS).map((t) => t.panel)), OTHER_PANEL, ENTERED_PANEL];

function enteredRange(min: number | null, max: number | null) {
  if (min !== null && max !== null) return `${min} - ${max}`;
  if (max !== null) return `≤ ${max}`;
  if (min !== null) return `≥ ${min}`;
  return "";
}

function enteredFlag(value: number, min: number | null, max: number | null): Flag {
  if (min === null && max === null) return "unknown";
  if (min !== null && value < min) return "low";
  if (max !== null && value > max) return "high";
  return "normal";
}

/** A report with medicines on it: a prescription, or a hospital stay or other report that listed medicines. */
export type Prescription = { id: string; date: string; by: string; kind: ReportKind; medicines: PrescribedMedicine[] };

export type Results = {
  tests: TestHistory[];
  /** Reports that were read into results. */
  reportCount: number;
  medicines: MedicineSpan[];
  /** The most recent report with medicines on it. */
  latestPrescription: Prescription | null;
  /** Every report with medicines on it, oldest first. */
  prescriptions: Prescription[];
};

/** Loaded once per request: the Results layout and page share it. */
/** A medicine list as names and doses, for telling copies of one prescription apart from a new one. */
const doses = (medicines: { name: string; dosage: string }[]) =>
  JSON.stringify(medicines.map((m) => `${m.name.trim().toLowerCase()}|${m.dosage.replace(/\s+/g, "").toLowerCase()}`).sort());

export const loadResults = cache(async (email: string): Promise<Results> => {
  const [rows, labs] = await Promise.all([
    // Newest saved first: when the same report was saved more than once, its newest copy is the one kept.
    reportRows(email),
    prisma.lab.findMany({ where: { user: { email } }, orderBy: { date: "asc" } }),
  ]);

  const groups = new Map<string, { key: string; points: ResultPoint[] }>();
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const add = (key: string, point: ResultPoint) => {
    const g = groups.get(key) ?? { key, points: [] };
    // A report saved twice gives the same result twice on one day: it counts once, as the newest copy.
    const copy =
      point.reportId &&
      g.points.some((p) => p.reportId && p.date === point.date && same(p.value, point.value) && same(p.unit, point.unit) && same(p.source, point.source));
    if (!copy) g.points.push(point);
    groups.set(key, g);
  };

  let reportCount = 0;
  const prescriptions: Prescription[] = [];
  for (const row of rows) {
    const data = readReportData(row.extractedData, row.summary);
    if (!data) continue;
    reportCount++;
    const date = day(row.reportDate ?? row.uploadDate);
    const title = reportTitle(data.reportType, data.tests.map((t) => t.section));
    for (const t of data.tests)
      add(testKey(t), {
        date, dateIsPrinted: !!data.reportDate, value: t.value, unit: t.unit, refRange: t.refRange, flag: t.flag,
        printedName: t.name, source: data.facility, reportId: row.id, reportTitle: title,
      });
    // A prescription saved twice counts once too, as its newest copy. Copies are compared by each medicine's name and
    // dose: two readings of one page can split "1 tablet twice daily" between frequency and instructions differently.
    const twice = prescriptions.some((p) => p.date === date && p.by === data.facility && doses(p.medicines) === doses(data.medicines));
    if (data.medicines.length && !twice)
      prescriptions.push({ id: row.id, date, by: data.facility, kind: reportKind(data.reportType, data.tests.length), medicines: data.medicines });
  }

  for (const l of labs)
    add(`entered:${l.name.toLowerCase().replace(/[^a-z0-9]/g, "")}`, {
      date: day(l.date), dateIsPrinted: true, value: String(l.value), unit: l.unit,
      refRange: enteredRange(l.normalRangeMin, l.normalRangeMax), flag: enteredFlag(l.value, l.normalRangeMin, l.normalRangeMax),
      printedName: l.name, source: ENTERED_PANEL, enteredId: l.id,
    });

  const tests = [...groups.values()].map(({ key, points }): TestHistory => {
    points.sort((a, b) => a.date.localeCompare(b.date));
    const std = STANDARD_TESTS[key as StandardTestKey];
    const entered = key.startsWith("entered:");
    return {
      slug: resultSlug(key),
      name: std?.name ?? points.at(-1)!.printedName,
      panel: std?.panel ?? (entered ? ENTERED_PANEL : OTHER_PANEL),
      points,
      entered,
    };
  });

  // Standard panels and tests in the catalogue's order; the rest by name.
  tests.sort(
    (a, b) =>
      PANEL_ORDER.indexOf(a.panel) - PANEL_ORDER.indexOf(b.panel) ||
      (STANDARD_ORDER.get(a.slug) ?? Infinity) - (STANDARD_ORDER.get(b.slug) ?? Infinity) ||
      a.name.localeCompare(b.name),
  );

  const latestPrescription = prescriptions.reduce<Prescription | null>((a, p) => (!a || p.date > a.date ? p : a), null);
  prescriptions.sort((a, b) => a.date.localeCompare(b.date));
  return { tests, reportCount, medicines: medicineSpans(prescriptions), latestPrescription, prescriptions };
});
