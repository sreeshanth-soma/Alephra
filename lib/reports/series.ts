// A test's results as numbers in one unit, for sparklines and trend charts. Shared by server and client components.
import type { ResultPoint } from "./results";
import { parseRange, type Flag } from "./format";
import { inUnit, sameUnit, toNumber } from "./units";

export type SeriesPoint = { date: string; y: number; value: string; unit: string; flag: Flag; source: string; converted: boolean };

export type Series = {
  /** The unit of the latest numeric result; every point is in it. */
  unit: string;
  /** Oldest first. */
  points: SeriesPoint[];
  /** Results printed in another unit and converted (blood counts only). */
  converted: number;
  /** Numeric results left out because their unit can't be converted. */
  left: number;
  /** The range printed with the latest numeric result, shaded in charts. */
  range: { lo: number | null; hi: number | null } | null;
  rangeText: string;
};

export function seriesOf(points: ResultPoint[]): Series | null {
  const latest = points.findLast((p) => toNumber(p.value) !== null);
  if (!latest) return null;
  const out: SeriesPoint[] = [];
  let left = 0;
  const range = parseRange(latest.refRange);
  for (const p of points) {
    if (toNumber(p.value) === null) continue;
    const y = sameUnit(p.unit, latest.unit) || rangeAgrees(p, latest.unit, range) ? inUnit(p.value, p.unit, latest.unit) : null;
    if (y === null) left++;
    else out.push({ date: p.date, y, value: p.value, unit: p.unit, flag: p.flag, source: p.source, converted: !sameUnit(p.unit, latest.unit) });
  }
  return {
    unit: latest.unit,
    points: out,
    converted: out.filter((p) => p.converted).length,
    left,
    range,
    rangeText: latest.refRange,
  };
}

/**
 * Before a blood count is converted, its own printed range is converted too and must land near the latest range.
 * Some labs print "Cells/cumm" beside every count, red cells included ("5.2, range 4.5 - 5.5"): converting that
 * label would chart the result a million times too low, so it is left out instead. Ranges more than ten times
 * apart can only mean a wrong label. Results without a comparable range are converted as before.
 */
function rangeAgrees(p: ResultPoint, to: string, latest: Series["range"]) {
  const own = parseRange(p.refRange);
  const [a, b] = own?.hi != null && latest?.hi != null ? [own.hi, latest.hi] : own?.lo != null && latest?.lo != null ? [own.lo, latest.lo] : [null, null];
  if (a === null || b === null || b === 0) return true;
  const converted = inUnit(String(a), p.unit, to);
  return converted === null || (converted / b > 0.1 && converted / b < 10);
}

/** Round tick values for an axis from min to max. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count + 0.5) ?? 10 * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

/** Lowest and highest values to show: the points and the range, padded, never the same. */
export function valueDomain(series: Series): [number, number] {
  const ys = series.points.map((p) => p.y);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (series.range?.lo != null) lo = Math.min(lo, series.range.lo);
  if (series.range?.hi != null) hi = Math.max(hi, series.range.hi);
  if (hi - lo < 1e-9) {
    const pad = Math.abs(lo) * 0.1 || 1;
    return [lo - pad, hi + pad];
  }
  return [lo, hi];
}

/** "0.50 - 1.10" -> "0.50 to 1.10"; "< 200" -> "below 200". */
export const rangeWords = (range: string) =>
  range.replace(/\s*[-–—]\s*/, " to ").replace(/^\s*(<=?|≤|upto|up to)\s*/i, "up to ").replace(/^\s*(>=?|≥)\s*/, "above ");

/**
 * How the latest results moved: the direction of the last change and how many changes in a row went that way
 * ("higher than the test before, 12 times in a row"). Null with fewer than two results.
 */
export function streak(series: Series): { dir: "up" | "down" | "same"; count: number } | null {
  const P = series.points;
  if (P.length < 2) return null;
  const step = (i: number) => Math.sign(P[i].y - P[i - 1].y);
  const dir = step(P.length - 1);
  let count = 0;
  for (let i = P.length - 1; i > 0 && step(i) === dir; i--) count++;
  return { dir: dir > 0 ? "up" : dir < 0 ? "down" : "same", count };
}

const decimalsOf = (value: string) => (value.trim().split(".")[1] ?? "").length;

/** The change from the first result to the latest, to as many decimals as the lab printed: "+0.49", "−12". */
export function changeSinceFirst(series: Series): string {
  const first = series.points[0], last = series.points.at(-1)!;
  const places = Math.max(decimalsOf(last.value), first.converted ? 0 : decimalsOf(first.value));
  const d = Number((last.y - first.y).toFixed(places));
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(places)}`;
}
