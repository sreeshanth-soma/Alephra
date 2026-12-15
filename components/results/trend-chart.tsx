"use client";

import { useEffect, useRef, useState } from "react";
import { flagWord, formatDate, isOutOfRange } from "@/lib/reports/format";
import type { MedicineSpan } from "@/lib/reports/medicines";
import { niceTicks, valueDomain, type Series } from "@/lib/reports/series";

const time = (d: string) => Date.parse(`${d}T00:00:00Z`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthYear = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const decimals = (n: number) => (String(n).split(".")[1] ?? "").length;

type Axis = { x: (d: string) => number; left: number; right: number; width: number; t0: number; t1: number };

/**
 * A test's history: one line, the latest range shaded, a dot per result (red when outside the range). Hover, or focus
 * and use the arrow keys, to read each result. Below it, on the same time axis, the medicines from the user's
 * prescriptions. The results table on the page has every value, so the chart is for seeing the shape.
 */
export function TrendChart({ name, series, medicines, today }: { name: string; series: Series; medicines: MedicineSpan[]; today: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [tipLeft, setTipLeft] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const P = series.points;
  const last = P.at(-1)!;
  const W = Math.max(280, width);
  const compact = W < 520;
  const H = compact ? 220 : 260;
  const [lo, hi] = valueDomain(series);
  const ticks = niceTicks(lo - (hi - lo) * 0.08, hi + (hi - lo) * 0.08, 4);
  const y0 = ticks[0], y1 = ticks.at(-1)!;
  const places = Math.max(0, ...ticks.map(decimals));
  const tickLabel = (v: number) => v.toFixed(places);
  const M = { l: Math.max(34, 10 + 7 * Math.max(...ticks.map((t) => tickLabel(t).length))), r: compact ? 46 : 72, t: 14, b: 26 };
  const firstYear = Number(P[0].date.slice(0, 4)), lastYear = Number(last.date.slice(0, 4));
  const t0 = Date.UTC(firstYear, 0, 1), t1 = Date.UTC(lastYear + 1, 0, 1);
  const x = (d: string) => M.l + ((time(d) - t0) / (t1 - t0)) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - (v - y0) / (y1 - y0)) * (H - M.t - M.b);
  const r = series.range;
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const yearStep = (W - M.l - M.r) / years.length < 40 ? 2 : 1;
  const axis: Axis = { x, left: M.l, right: W - M.r, width: W, t0, t1 };

  const onIn = (i: number) => medicines.filter((s) => s.start <= P[i].date && (s.end ?? (s.ongoing ? today : s.start)) >= P[i].date);

  // Keep the tooltip inside the chart: right of the point, or left of it near the right edge.
  useEffect(() => {
    if (active === null || !tip.current) return;
    const tw = tip.current.offsetWidth, px = x(P[active].date);
    setTipLeft(px + 14 + tw > W ? Math.max(0, px - tw - 14) : px + 14);
    // x depends only on the values below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, W]);

  const nearest = (clientX: number, svg: SVGSVGElement) => {
    const bx = clientX - svg.getBoundingClientRect().left;
    let best = 0;
    P.forEach((p, i) => {
      if (Math.abs(x(p.date) - bx) < Math.abs(x(P[best].date) - bx)) best = i;
    });
    return best;
  };

  const a = active === null ? null : P[active];
  return (
    <div>
      <div
        ref={box}
        className="relative mt-6 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
        style={{ minHeight: H }}
        tabIndex={0}
        role="img"
        aria-label={`${name} from ${formatDate(P[0].date)} to ${formatDate(last.date)}. Latest ${last.value} ${last.unit}. Use the arrow keys to read each result.`}
        onFocus={() => setActive((i) => i ?? P.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? P.length) - 1));
          else if (e.key === "ArrowRight") setActive((i) => Math.min(P.length - 1, (i ?? -1) + 1));
          else return;
          e.preventDefault();
        }}
      >
        {width > 0 && (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block overflow-visible text-xs" aria-hidden>
            {r && (
              <rect
                x={M.l}
                y={r.hi != null ? y(r.hi) : M.t}
                width={W - M.l - M.r}
                height={Math.max(0, (r.lo != null ? y(r.lo) : H - M.b) - (r.hi != null ? y(r.hi) : M.t))}
                fill="hsl(var(--band))"
              />
            )}
            {ticks.map((v) => (
              <g key={v}>
                <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="hsl(var(--border))" />
                <text x={M.l - 8} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground tabular-nums">
                  {tickLabel(v)}
                </text>
              </g>
            ))}
            {years.map((yr, i) => (
              <g key={yr}>
                <line x1={x(`${yr}-01-01`)} x2={x(`${yr}-01-01`)} y1={H - M.b} y2={H - M.b + 5} stroke="hsl(var(--line-strong))" />
                {i % yearStep === 0 && (
                  <text x={x(`${yr}-01-01`) + 4} y={H - 6} className="fill-muted-foreground tabular-nums">
                    {yr}
                  </text>
                )}
              </g>
            ))}
            {r &&
              (
                [
                  [r.hi, "upper"],
                  [r.lo, "lower"],
                ] as const
              ).map(([v, label]) =>
                v == null ? null : (
                  <g key={label}>
                    <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} strokeDasharray="6 4" />
                    {!compact && (
                      <text x={W - M.r + 8} y={y(v) + 4} className="fill-muted-foreground tabular-nums">
                        {label} {v.toFixed(Math.max(places, decimals(v)))}
                      </text>
                    )}
                  </g>
                ),
              )}
            <polyline
              points={P.map((p) => `${x(p.date)},${y(p.y)}`).join(" ")}
              fill="none"
              stroke="hsl(var(--series))"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {P.map((p, i) => (
              <circle
                key={i}
                cx={x(p.date)}
                cy={y(p.y)}
                r={4.5}
                fill={isOutOfRange(p.flag) ? "hsl(var(--flag))" : "hsl(var(--foreground))"}
                stroke="hsl(var(--card))"
                strokeWidth={2}
              />
            ))}
            <text x={x(last.date) + 9} y={y(last.y) + 4} className="fill-foreground font-semibold tabular-nums">
              {last.value}
            </text>
            {a && (
              <>
                <line x1={x(a.date)} x2={x(a.date)} y1={M.t} y2={H - M.b} stroke="hsl(var(--muted-foreground))" />
                <circle cx={x(a.date)} cy={y(a.y)} r={7} fill="none" stroke="hsl(var(--foreground))" strokeWidth={1.5} />
              </>
            )}
            <rect
              x={M.l}
              y={0}
              width={W - M.l - M.r + 20}
              height={H}
              fill="transparent"
              className="cursor-crosshair"
              onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget.ownerSVGElement!))}
              onPointerLeave={() => setActive(null)}
            />
          </svg>
        )}
        {a && (
          <div
            ref={tip}
            className="pointer-events-none absolute z-10 min-w-[180px] max-w-[260px] rounded-lg border border-border bg-card px-3 py-2.5 text-[13px] shadow-lg"
            style={{ left: tipLeft, top: Math.max(0, y(a.y) - 30) }}
          >
            <div className="text-[15px] font-semibold tabular-nums">
              {a.converted ? `${a.y} ${series.unit}` : `${a.value} ${a.unit}`}
              {isOutOfRange(a.flag) && <span className="ml-1.5 text-flag">{flagWord(a.flag)}</span>}
            </div>
            {a.converted && <div className="text-muted-foreground">Printed as {a.value} {a.unit}</div>}
            <div className="mt-0.5 text-muted-foreground">
              {formatDate(a.date)}, {a.source}
            </div>
            {medicines.length > 0 && (
              <div className="mt-2 border-t border-border pt-2 text-muted-foreground">
                {(() => {
                  const on = onIn(active!);
                  return on.length ? `Prescribed then: ${on.map((s) => `${s.name} ${s.dose}`).join(", ")}` : "No medicines prescribed then";
                })()}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-4 text-[12.5px] text-muted-foreground">
        {r && (
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-3.5 rounded-sm bg-band" aria-hidden />
            Range on the latest report, {series.rangeText} {series.unit}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-2.5 rounded-full bg-flag" aria-hidden />
          Outside the range
        </span>
      </div>
      {width > 0 && <MedicineLane spans={medicines} axis={axis} today={today} />}
    </div>
  );
}

/** Each medicine's courses as bars on the chart's time axis, from the prescriptions only. */
function MedicineLane({ spans, axis, today }: { spans: MedicineSpan[]; axis: Axis; today: string }) {
  const endOf = (s: MedicineSpan) => s.end ?? (s.ongoing ? today : s.start);
  const shown = spans.filter((s) => time(endOf(s)) >= axis.t0 && time(s.start) < axis.t1);
  if (!shown.length) return null;
  const names = [...new Set(shown.map((s) => s.name))];
  const rowH = 30, H = names.length * rowH + 4, narrow = axis.width < 520;
  const clip = (d: string) => Math.min(axis.right, Math.max(axis.left, axis.x(d)));
  return (
    <section className="mt-7" aria-labelledby="lane-h">
      <h2 id="lane-h" className="text-sm font-semibold">
        Medicines from your prescriptions
      </h2>
      <p className="mb-2 mt-0.5 text-[12.5px] text-muted-foreground">What was prescribed and for how long. It doesn&apos;t show whether a medicine changed this result.</p>
      <svg width={axis.width} height={H} viewBox={`0 0 ${axis.width} ${H}`} className="block overflow-visible text-xs" role="img" aria-label="Medicines from your prescriptions over the same years">
        {names.map((n, i) => {
          const segs = shown.filter((s) => s.name === n);
          const top = i * rowH;
          const sx = clip(segs[0].start);
          const alignRight = !narrow && sx > axis.right - 170;
          const label = segs.map((s, k) => (k ? `${s.dose} from ${monthYear(s.start)}` : `${n} ${s.dose}`)).join(", then ");
          return (
            <g key={n}>
              <text x={narrow ? 0 : alignRight ? clip(endOf(segs.at(-1)!)) : sx} y={top + 12} textAnchor={alignRight ? "end" : "start"} className="fill-foreground">
                {label}
              </text>
              {segs.map((s) => {
                const a = clip(s.start), b = Math.max(a + 4, clip(endOf(s)) - 1);
                const until = s.end ? ` to ${formatDate(s.end)}` : s.ongoing ? ", ongoing" : ", no duration printed";
                return (
                  <rect key={s.start + s.dose} x={a} y={top + 17} width={b - a} height={7} rx={2} fill="hsl(var(--med))">
                    <title>{`${s.name} ${s.dose}${s.frequency ? `, ${s.frequency.toLowerCase()}` : ""}, from ${formatDate(s.start)}${until}. ${s.by}.`}</title>
                  </rect>
                );
              })}
            </g>
          );
        })}
      </svg>
    </section>
  );
}
