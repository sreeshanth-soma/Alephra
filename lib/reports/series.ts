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
  for (const p of points) {
    if (toNumber(p.value) === null) continue;
    const y = inUnit(p.value, p.unit, latest.unit);
    if (y === null) left++;
    else out.push({ date: p.date, y, value: p.value, unit: p.unit, flag: p.flag, source: p.source, converted: !sameUnit(p.unit, latest.unit) });
  }
  return {
    unit: latest.unit,
    points: out,
    converted: out.filter((p) => p.converted).length,
    left,
    range: parseRange(latest.refRange),
    rangeText: latest.refRange,
  };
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
