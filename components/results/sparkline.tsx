import { isOutOfRange } from "@/lib/reports/format";
import type { Series } from "@/lib/reports/series";

const time = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** The last ten results as a small line, with the range shaded. Decorative: the row's text gives the latest value. */
export function Sparkline({ series, width = 96, height = 28 }: { series: Series | null; width?: number; height?: number }) {
  const ps = series?.points.slice(-10) ?? [];
  // A line needs results on at least two days.
  if (!series || new Set(ps.map((p) => p.date)).size < 2) return null;
  const r = series.range;
  let lo = Math.min(...ps.map((p) => p.y)), hi = Math.max(...ps.map((p) => p.y));
  if (r?.lo != null) lo = Math.min(lo, r.lo);
  if (r?.hi != null) hi = Math.max(hi, r.hi);
  const pad = (hi - lo) * 0.12 || 1;
  lo -= pad;
  hi += pad;
  const t0 = time(ps[0].date), t1 = time(ps.at(-1)!.date);
  const x = (d: string) => 3 + ((time(d) - t0) / (t1 - t0 || 1)) * (width - 8);
  const y = (v: number) => height - 3 - ((v - lo) / (hi - lo)) * (height - 6);
  const last = ps.at(-1)!;
  const bandTop = r?.hi != null ? Math.max(0, y(r.hi)) : 0;
  const bandBottom = r?.lo != null ? Math.min(height, y(r.lo)) : height;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block flex-none">
      {r && <rect x={0} y={bandTop} width={width} height={Math.max(1, bandBottom - bandTop)} rx={2} fill="hsl(var(--band))" />}
      <polyline
        points={ps.map((p) => `${x(p.date)},${y(p.y)}`).join(" ")}
        fill="none"
        stroke="hsl(var(--series))"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(last.date)}
        cy={y(last.y)}
        r={3}
        fill={isOutOfRange(last.flag) ? "hsl(var(--flag))" : "hsl(var(--foreground))"}
        stroke="hsl(var(--card))"
        strokeWidth={1.5}
      />
    </svg>
  );
}
