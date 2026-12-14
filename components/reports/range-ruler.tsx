import { isNumeric, isOutOfRange, parseRange } from "@/lib/reports/format";

/** Where a value sits against its printed range: a short scale with the range shaded. Decorative: the text says it. */
export function RangeRuler({ value, range, flag, width = 104 }: { value: string; range: string; flag: string; width?: number }) {
  const r = parseRange(range);
  if (!r || !isNumeric(value)) return null;
  const v = Number(value);
  let lo: number, hi: number;
  if (r.lo != null && r.hi != null) {
    const span = r.hi - r.lo;
    lo = Math.min(r.lo - span * 0.6, v);
    hi = Math.max(r.hi + span * 0.6, v);
  } else if (r.hi != null) {
    lo = 0;
    hi = Math.max(r.hi * 1.6, v * 1.15);
  } else {
    lo = 0;
    hi = Math.max(r.lo! * 1.6, v * 1.15);
  }
  lo = Math.max(0, lo - (hi - lo) * 0.04);
  hi += (hi - lo) * 0.04;
  if (!(hi > lo)) return null;
  const x = (t: number) => 4 + ((t - lo) / (hi - lo)) * (width - 8);
  const bandStart = x(r.lo ?? lo);
  const bandEnd = r.hi != null ? x(r.hi) : width - 2;
  return (
    <svg width={width} height={16} viewBox={`0 0 ${width} 16`} aria-hidden className="inline-block align-middle">
      <line x1={2} x2={width - 2} y1={8} y2={8} stroke="hsl(var(--line-strong))" strokeWidth={1.5} strokeLinecap="round" />
      <rect x={bandStart} y={3} width={Math.max(2, bandEnd - bandStart)} height={10} rx={2} fill="hsl(var(--band))" />
      <circle cx={x(v)} cy={8} r={4} fill={isOutOfRange(flag) ? "hsl(var(--flag))" : "hsl(var(--foreground))"} stroke="hsl(var(--card))" strokeWidth={2} />
    </svg>
  );
}
