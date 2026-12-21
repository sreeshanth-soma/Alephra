// When each medicine was prescribed, from the medicines read off uploaded prescriptions. Shared by server and
// client components. It says what was prescribed and for how long, never whether it was taken.

import { formatDate } from "./format";

export type PrescribedMedicine = { name: string; dosage: string; frequency: string; duration: string };

export type MedicineSpan = {
  name: string;
  dose: string;
  frequency: string;
  /** As printed: "3 months", "Ongoing", or "" when none was printed. */
  duration: string;
  /** YYYY-MM-DD: the date of the prescription. */
  start: string;
  /**
   * When the course ends: start plus the printed duration, or the date of a later prescription that changed the
   * dose. Null when it is still ongoing, or when no duration was printed.
   */
  end: string | null;
  ongoing: boolean;
  /** Who prescribed it: the facility or doctor on the prescription. */
  by: string;
  reportId: string;
};

export const isOngoing = (duration: string) => /^(ongoing|continue|to continue|long[- ]?term|lifelong)/i.test(duration.trim());

/** "2026-01-10" plus "3 months" -> "2026-04-10"; null when the duration isn't a number of days, weeks, months or years. */
export function addDuration(start: string, duration: string): string | null {
  const m = duration.match(/(\d+)\s*(day|week|month|year)s?/i);
  if (!m) return null;
  const d = new Date(`${start}T00:00:00Z`), n = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === "day") d.setUTCDate(d.getUTCDate() + n);
  if (unit === "week") d.setUTCDate(d.getUTCDate() + 7 * n);
  if (unit === "month") d.setUTCMonth(d.getUTCMonth() + n);
  if (unit === "year") d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
}

/** "Twice daily, until 10 Apr 2026" for a medicine on a prescription dated `prescribed`; ended is true once the course is over. */
export function medicineDetail(m: PrescribedMedicine, prescribed: string, today: string) {
  const end = isOngoing(m.duration) ? null : addDuration(prescribed, m.duration);
  const how = m.frequency || "";
  if (!end) return { text: [how, isOngoing(m.duration) ? "ongoing" : ""].filter(Boolean).join(", "), ended: false };
  if (end < today) return { text: [how, `${m.duration.toLowerCase()} course, ended ${formatDate(end)}`].filter(Boolean).join(", "), ended: true };
  return { text: [how, `until ${formatDate(end)}`].filter(Boolean).join(", "), ended: false };
}

/**
 * One span per course. An ongoing medicine that a later prescription lists again at the same dose stays one span;
 * a new dose starts a new span and ends the old one on that date. Listed again on the same day at the same dose
 * (a discharge summary and a prescription from that day), it is the same course.
 */
export function medicineSpans(
  prescriptions: { id: string; date: string; by: string; medicines: PrescribedMedicine[] }[],
): MedicineSpan[] {
  const spans: MedicineSpan[] = [];
  const running = new Map<string, MedicineSpan>();
  for (const p of [...prescriptions].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const m of p.medicines) {
      const name = m.name.trim(), key = name.toLowerCase(), ongoing = isOngoing(m.duration);
      if (spans.some((s) => s.start === p.date && s.name.toLowerCase() === key && sameDose(s.dose, m.dosage))) continue;
      const open = running.get(key);
      if (open && open.dose === m.dosage && ongoing) continue;
      if (open) {
        open.end = p.date;
        open.ongoing = false;
        running.delete(key);
      }
      const span: MedicineSpan = {
        name, dose: m.dosage, frequency: m.frequency, duration: m.duration, start: p.date,
        end: ongoing ? null : addDuration(p.date, m.duration), ongoing, by: p.by, reportId: p.id,
      };
      spans.push(span);
      if (ongoing) running.set(key, span);
    }
  }
  return spans;
}

const medKey = (m: { name: string }) => m.name.trim().toLowerCase();
const sameDose = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export type MedicineList = { id: string; date: string; by: string; kind: string; medicines: PrescribedMedicine[] };

export type PrescriptionChanges = {
  /** The prescription before it, or null for the first one. */
  before: MedicineList | null;
  /** On this one, not on the one before. */
  added: PrescribedMedicine[];
  /** On both, at a different dose. */
  changed: { name: string; from: string; to: string }[];
  /**
   * On the one before, not on this one. Shown as "not on this one", never as stopped: a prescription from another
   * doctor, for another problem, leaves out medicines nobody stopped.
   */
  left: PrescribedMedicine[];
};

/**
 * A prescription against the prescription before it. Hospital stays and other reports that list medicines are left
 * out on both sides: their lists are courses given during a stay, not what a doctor prescribed to take home.
 * `lists` come oldest first, as Results loads them.
 */
export function prescriptionChanges(lists: MedicineList[], id: string): PrescriptionChanges | null {
  const rx = lists.filter((p) => p.kind === "prescription");
  const i = rx.findIndex((p) => p.id === id);
  if (i < 0) return null;
  const now = rx[i].medicines, before = i > 0 ? rx[i - 1] : null;
  if (!before) return { before, added: [], changed: [], left: [] };
  const was = new Map(before.medicines.map((m) => [medKey(m), m]));
  const is = new Set(now.map(medKey));
  return {
    before,
    added: now.filter((m) => !was.has(medKey(m))),
    changed: now.flatMap((m) => {
      const w = was.get(medKey(m));
      return w && w.dosage.trim() && m.dosage.trim() && !sameDose(w.dosage, m.dosage) ? [{ name: m.name.trim(), from: w.dosage.trim(), to: m.dosage.trim() }] : [];
    }),
    left: before.medicines.filter((m) => !is.has(medKey(m))),
  };
}

export type SinceWhen = { since: string; before: { dose: string; start: string } | null };

/**
 * When an ongoing medicine on the prescription of `date` started at its dose: the start of its course in `spans`, the
 * dates the test charts draw. When the dose changed, the dose before it and when that began. Null for courses with an
 * end, which start on the prescription's own date.
 */
export function sinceWhen(spans: MedicineSpan[], m: PrescribedMedicine, date: string): SinceWhen | null {
  if (!isOngoing(m.duration)) return null;
  const mine = spans.filter((s) => medKey(s) === medKey(m));
  const span = mine
    .filter((s) => s.dose === m.dosage && s.start <= date && (s.end === null || s.end >= date))
    .reduce<MedicineSpan | null>((a, s) => (!a || s.start > a.start ? s : a), null);
  if (!span) return null;
  const prior = mine.find((s) => s.end === span.start && !sameDose(s.dose, span.dose) && s.dose.trim() !== "");
  return { since: span.start, before: prior ? { dose: prior.dose.trim(), start: prior.start } : null };
}
