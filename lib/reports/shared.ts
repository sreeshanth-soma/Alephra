// What a share link shows. Links made from 15 Dec 2026 keep this snapshot as JSON in ShareLink.reportData; older links
// kept the report's text, which the shared page shows as text. Shared by the report page (server) and the shared page.
import type { ReportExtraction } from "@/lib/ai/report-schema";

type Test = ReportExtraction["tests"][number];
type Medicine = ReportExtraction["medicines"][number];

export const SHARED_FORMAT = "alephra-report-v1";

export type SharedReport = {
  format: typeof SHARED_FORMAT;
  title: string;
  /** YYYY-MM-DD: the printed date, or the day it was saved when none was printed. */
  date: string;
  dateIsPrinted: boolean;
  facility: string;
  tests: Test[];
  medicines: Medicine[];
  notes: string;
};

const FLAGS = new Set<string>(["low", "normal", "high", "abnormal", "unknown"]);
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const text = (v: unknown) => (typeof v === "string" ? v : "");

/** The snapshot in a share link, or null for a link that holds text. The data comes from a URL anyone can open, so every field is checked. */
export function readShared(stored: string): SharedReport | null {
  if (!stored.startsWith("{")) return null;
  let raw: Record<string, unknown>;
  try {
    raw = record(JSON.parse(stored));
  } catch {
    return null;
  }
  if (raw.format !== SHARED_FORMAT || !Array.isArray(raw.tests) || !Array.isArray(raw.medicines)) return null;
  const date = text(raw.date);
  return {
    format: SHARED_FORMAT,
    title: text(raw.title),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
    dateIsPrinted: raw.dateIsPrinted === true,
    facility: text(raw.facility),
    tests: raw.tests.map(record).map((t) => ({
      section: text(t.section),
      name: text(t.name),
      value: text(t.value),
      unit: text(t.unit),
      refRange: text(t.refRange),
      flag: (FLAGS.has(text(t.flag)) ? t.flag : "unknown") as Test["flag"],
      standardName: (text(t.standardName) || "other") as Test["standardName"],
    })),
    medicines: raw.medicines.map(record).map((m) => ({
      name: text(m.name),
      dosage: text(m.dosage),
      frequency: text(m.frequency),
      duration: text(m.duration),
      instructions: text(m.instructions),
    })),
    notes: text(raw.notes),
  };
}
