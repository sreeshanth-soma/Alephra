import { isNumeric, isOutOfRange, parseRange } from "@/lib/reports/format";

/** True when a ruler can be drawn: a number and a range written as numbers. */
export const canRule = (value: string, range: string) => isNumeric(value) && parseRange(range) !== null;

/**
 * Where a value sits against its printed range: a track with the range in green, the value as a dot (red with a
 * halo when outside) and, when given, the previous result as a hollow ring. Decorative: the text beside it says it.
 */
export function RangeRuler({
  value,
  range,
  flag,
  previous,
  width = 104,
}: {
  value: string;
  range: string;
  flag: string;
  /** The previous result in the same unit, if any. */
  previous?: string;
  width?: number;
}) {
  const r = parseRange(range);
  if (!r || !isNumeric(value)) return null;
  const v = Number(value);
  const p = previous !== undefined && isNumeric(previous) ? Number(previous) : null;
  const values = p === null ? [v] : [v, p];
  let lo: number, hi: number;
  if (r.lo != null && r.hi != null) {
    const span = r.hi - r.lo;
    lo = Math.min(r.lo - span * 0.55, ...values);
    hi = Math.max(r.hi + span * 0.55, ...values);
  } else if (r.hi != null) {
    lo = 0;
    hi = Math.max(r.hi * 1.3, ...values.map((x) => x * 1.1));
  } else {
    lo = Math.min(r.lo! * 0.75, ...values.map((x) => x * 0.9));
    hi = Math.max(r.lo! * 1.3, ...values.map((x) => x * 1.1));
  }
  if (Math.min(...values) >= 0) lo = Math.max(0, lo);
  if (!(hi > lo)) return null;

  const pad = 9;
  const x = (t: number) => pad + ((t - lo) / (hi - lo)) * (width - pad * 2);
  const bandStart = r.lo != null ? x(r.lo) : pad - 3;
  const bandEnd = r.hi != null ? x(r.hi) : width - pad + 3;
  const out = isOutOfRange(flag);
  return (
    <svg width={width} height={20} viewBox={`0 0 ${width} 20`} aria-hidden className="inline-block flex-none align-middle">
      <rect x={pad - 3} y={7} width={width - pad * 2 + 6} height={6} rx={3} fill="var(--sunk)" />
      <rect x={bandStart} y={7} width={Math.max(3, bandEnd - bandStart)} height={6} rx={3} fill="var(--in-soft)" />
      {p !== null && p !== v && <circle cx={x(p)} cy={10} r={3.5} fill="none" stroke="var(--faint)" strokeWidth={1.4} />}
      {out && <circle cx={x(v)} cy={10} r={9} fill="var(--halo)" />}
      <circle cx={x(v)} cy={10} r={5.5} fill={out ? "var(--out)" : flag === "normal" ? "var(--in)" : "hsl(var(--foreground))"} stroke="hsl(var(--card))" strokeWidth={2} />
    </svg>
  );
}
