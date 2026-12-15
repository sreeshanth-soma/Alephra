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
 * a new dose starts a new span and ends the old one on that date.
 */
export function medicineSpans(
  prescriptions: { id: string; date: string; by: string; medicines: PrescribedMedicine[] }[],
): MedicineSpan[] {
  const spans: MedicineSpan[] = [];
  const running = new Map<string, MedicineSpan>();
  for (const p of [...prescriptions].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const m of p.medicines) {
      const name = m.name.trim(), key = name.toLowerCase(), ongoing = isOngoing(m.duration);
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
