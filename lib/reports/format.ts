// Display helpers for reports and results, shared by server and client components.
import type { TestHistory } from "./results";

export type Flag = "low" | "normal" | "high" | "abnormal" | "unknown";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-11-24" -> "24 Nov 2026". */
export const formatDate = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;

/** Outside the reference range: the flags the upload model sets when a value is not normal. */
export const isOutOfRange = (flag: string) => flag === "high" || flag === "low" || flag === "abnormal";

export const flagWord = (flag: string) => ({ high: "High", low: "Low", abnormal: "Outside range" })[flag] ?? "";

export const isNumeric = (value: string) => /^-?\d+(\.\d+)?$/.test(value.trim());

/** A printed reference range as numbers: "0.50 - 1.10", "< 200", "> 90". Null for anything else ("Negative"). */
export function parseRange(range: string): { lo: number | null; hi: number | null } | null {
  const s = range
    .replace(/\s+/g, "")
    .replace(/(\d),(?=\d{2,3}(?:\D|$))/g, "$1") // digit grouping: "4,000 - 10,000", "1,50,000 - 4,10,000"
    .replace(/[–—]/g, "-")
    .replace(/(\d)to(\d)/i, "$1-$2");
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/))) return { lo: Number(m[1]), hi: Number(m[2]) };
  if ((m = s.match(/^(?:<=?|upto|≤)(\d+(?:\.\d+)?)$/i))) return { lo: null, hi: Number(m[1]) };
  if ((m = s.match(/^(?:>=?|≥)(\d+(?:\.\d+)?)$/))) return { lo: Number(m[1]), hi: null };
  return null;
}

const isCapitalized = (word: string) => /^[A-Z][a-z]+$/.test(word);

/** "Kidney Function Test" -> "Kidney function test"; abbreviations (CBC, HbA1c) are kept. */
function sentenceCase(text: string) {
  return text
    .split(" ")
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : isCapitalized(w) ? w.toLowerCase() : w))
    .join(" ");
}

/** Panel headings are often printed in capitals: "COMPLETE BLOOD COUNT (CBC)" -> "Complete blood count (CBC)". */
function tidyHeading(heading: string) {
  if (/[a-z]/.test(heading)) return sentenceCase(heading.trim());
  const lowered = heading.trim().replace(/[^()]+(?=\(|$)/g, (outside) => outside.toLowerCase());
  return lowered.charAt(0).toUpperCase() + lowered.slice(1);
}

/** "Kidney function and urine" → "kidney function and urine" mid-sentence; "HbA1c" and "CBC" stay as they are. */
export const lowerFirst = (text: string) => text.replace(/^\S+/, (w) => (isCapitalized(w) ? w.toLowerCase() : w));

/**
 * A report's name in lists and headings. Lab reports are named by their panels ("Lipid profile",
 * "Complete blood count (CBC), diabetes panel and 3 more") because the type alone says only "Lab report".
 */
export function reportTitle(reportType: string, sections: string[]): string {
  const named = reportType.match(/^Lab report \((.+)\)$/i);
  if (named) return sentenceCase(named[1]);
  const panels = [...new Set(sections.map((s) => s.trim()).filter(Boolean).map(tidyHeading))];
  if (/^lab report/i.test(reportType) && panels.length) {
    const [first, ...rest] = panels;
    const shown = [first, ...rest.map(lowerFirst)];
    if (shown.length === 1) return shown[0];
    if (shown.length <= 3) return `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
    return `${shown.slice(0, 2).join(", ")} and ${shown.length - 2} more`;
  }
  return reportType.trim() ? sentenceCase(reportType.trim()) : "Report";
}

/** Panel heading for a results table: as printed, tidied. */
export const sectionHeading = (section: string) => (section.trim() ? tidyHeading(section) : "Results");

export type ReportKind = "lab" | "prescription" | "scan" | "stay" | "other";

/** What kind of report this is, from the type the reader printed ("Lab report", "Radiology report") and its contents. */
export function reportKind(reportType: string, testCount: number): ReportKind {
  const t = reportType.toLowerCase();
  if (/discharge/.test(t)) return "stay";
  if (/radiolog|scan|x-?ray|ultraso|sonograph|\bmri\b|\bct\b|imaging|echocardiog|mammog|doppler/.test(t)) return "scan";
  if (/\blab\b|patholog|blood test/.test(t) || testCount > 0) return "lab";
  if (/prescription/.test(t)) return "prescription";
  return "other";
}

/**
 * "Creatinine (serum)" reads as "creatinine" mid-sentence, "Urine protein / albumin" as "urine protein / albumin";
 * names with other capitals (eGFR, HbA1c, TSH, Vitamin D, Widal S. typhi O) keep their case.
 */
export const inSentence = (name: string) => {
  const plain = name.replace(/\s*\(.*?\)\s*/g, " ").trim();
  const [first = "", ...rest] = plain.split(/\s+/);
  return /^[A-Z][a-z]+,?$/.test(first) && !/[A-Z]/.test(rest.join(" ")) ? plain.toLowerCase() : plain;
};

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A test's address on the Results pages, from its grouping key: "creatinine", "other-vitamind3", "entered-hdl". */
export const resultSlug = (key: string) => key.replace(/^(other|entered):/, "$1-");

/**
 * Values typed in are kept apart from report results, so one test can appear twice, once from each. Here only the
 * newer of the two counts: a typed-in test and a report test are the same when they share a name (the add form
 * suggests the names already in the user's results). Two report tests are never matched by name, because different
 * tests can print the same one (urine and serum albumin); standard names keep those apart.
 */
export function newerOfSameName(tests: TestHistory[]) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const names = (t: TestHistory) => new Set([t.name, ...t.points.map((p) => p.printedName)].map(norm));
  const latest = (t: TestHistory) => t.points.at(-1)!.date;
  const newest = { entered: new Map<string, string>(), report: new Map<string, string>() };
  for (const t of tests) {
    const m = t.entered ? newest.entered : newest.report;
    for (const n of names(t)) if ((m.get(n) ?? "") < latest(t)) m.set(n, latest(t));
  }
  return tests.filter((t) => {
    const other = t.entered ? newest.report : newest.entered;
    return [...names(t)].every((n) => (other.get(n) ?? "") <= latest(t));
  });
}

/** Old reports and links hold the report's text, written as Markdown; shown without the markup characters. */
export const plainText = (text: string) =>
  text
    .replace(/\*\*|__/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .trim();
