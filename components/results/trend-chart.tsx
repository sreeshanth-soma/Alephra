"use client";

import { useEffect, useRef, useState } from "react";
import { flagWord, formatDate, isOutOfRange } from "@/lib/reports/format";
import type { MedicineSpan } from "@/lib/reports/medicines";
import { niceTicks, valueDomain, type Series } from "@/lib/reports/series";
import { OutChip } from "@/components/ui/status";
import { smoothPath } from "./smooth";

const time = (d: string) => Date.parse(`${d}T00:00:00Z`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthYear = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

type Axis = { x: (d: string) => number; left: number; right: number; width: number; t0: number; t1: number; compact: boolean };

/** The time axis: whole years when the results span more than one, otherwise whole months. */
function timeAxis(first: string, last: string) {
  const y0 = Number(first.slice(0, 4)), y1 = Number(last.slice(0, 4));
  if (y1 > y0)
    return {
      t0: Date.UTC(y0, 0, 1),
      t1: Date.UTC(y1 + 1, 0, 1),
      labels: Array.from({ length: y1 - y0 + 1 }, (_, i) => ({ at: Date.UTC(y0 + i, 6, 1), text: String(y0 + i) })),
    };
  const m0 = Number(first.slice(5, 7)) - 1, m1 = Number(last.slice(5, 7)) - 1;
  return {
    t0: Date.UTC(y0, m0, 1),
    t1: Date.UTC(y0, m1 + 1, 1),
    labels: Array.from({ length: m1 - m0 + 1 }, (_, i) => ({ at: Date.UTC(y0, m0 + i, 15), text: MONTHS[m0 + i] })),
  };
}

const medicineTitle = (s: MedicineSpan) =>
  `${s.name} ${s.dose}${s.frequency ? `, ${s.frequency.toLowerCase()}` : ""}, from ${formatDate(s.start)}${
    s.end ? ` to ${formatDate(s.end)}` : s.ongoing ? ", ongoing" : ", no duration printed"
  }. ${s.by}.`;

/**
 * A test's history: a smooth line through every result against the latest range (shaded, "In range"), the latest
 * result marked. Hover or tap, or focus and use the arrow keys, to read each result. Under it, on the same dates, the
 * medicines from the user's prescriptions. The results list on the page has every value; the chart shows the shape.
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
  const last = P.at(-1)!, first = P[0];
  const W = Math.max(280, width);
  const compact = W < 520;
  const H = compact ? 200 : 290;
  const r = series.range;
  const [lo, hi] = valueDomain(series);
  const padY = (hi - lo) * 0.12;
  const y0 = lo - padY, y1 = hi + padY;
  const M = { l: 6, r: compact ? 40 : 52, t: 26, b: 30 };
  const { t0, t1, labels } = timeAxis(first.date, last.date);
  const x = (d: string) => M.l + ((time(d) - t0) / (t1 - t0)) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - (v - y0) / (y1 - y0)) * (H - M.t - M.b);
  const base = H - M.b;
  const axis: Axis = { x, left: M.l, right: W - M.r, width: W, t0, t1, compact };
  // The numbers on the right: the range's bounds as printed, or round values when no range was printed.
  const printed = series.rangeText.match(/\d+(?:\.\d+)?/g) ?? [];
  const marks = r
    ? [
        ...(r.hi != null ? [{ v: r.hi, text: printed[r.lo != null ? 1 : 0] ?? String(r.hi) }] : []),
        ...(r.lo != null ? [{ v: r.lo, text: printed[0] ?? String(r.lo) }] : []),
      ]
    : [...new Set([niceTicks(lo, hi, 3)].flatMap((t) => [t[0], t.at(-1)!]))].filter((v) => v >= y0 && v <= y1).map((v) => ({ v, text: String(v) }));

  const pts = P.map((p): [number, number] => [x(p.date), y(p.y)]);
  const end = pts.at(-1)!;
  const line = smoothPath(pts);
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
  const lastOut = isOutOfRange(last.flag);
  const band = r && { top: r.hi != null ? y(r.hi) : M.t - 6, bottom: r.lo != null ? y(r.lo) : base };
  return (
    <div>
      <div
        ref={box}
        className="relative mt-3.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
        style={{ minHeight: H }}
        tabIndex={0}
        role="img"
        aria-label={`${name} from ${formatDate(first.date)} to ${formatDate(last.date)}${r ? `, against the range ${series.rangeText} ${series.unit}` : ""}. Latest ${last.value} ${last.unit}. Use the arrow keys to read each result.`}
        onFocus={() => setActive((i) => i ?? P.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? P.length) - 1));
          else if (e.key === "ArrowRight") setActive((i) => Math.min(P.length - 1, (i ?? -1) + 1));
          else if (e.key === "Escape") setActive(null);
          else return;
          e.preventDefault();
        }}
      >
        {width > 0 && (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block overflow-visible text-xs" aria-hidden>
            <defs>
              <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="hsl(var(--foreground))" stopOpacity={0.1} />
                <stop offset="1" stopColor="hsl(var(--foreground))" stopOpacity={0} />
              </linearGradient>
            </defs>
            {band && (
              <>
                <rect
                  x={M.l}
                  y={band.top}
                  width={W - M.l - M.r}
                  height={Math.max(0, band.bottom - band.top)}
                  rx={10}
                  fill="color-mix(in srgb, var(--in) 11%, transparent)"
                />
                {band.bottom - band.top > 26 && (
                  <text x={M.l + 12} y={band.bottom - 10} fill="var(--in-text)">
                    In range
                  </text>
                )}
              </>
            )}
            {marks.map((m) => (
              <text key={m.v} x={W - M.r + 8} y={y(m.v) + 4} fill="var(--faint)" className="tabular-nums">
                {m.text}
              </text>
            ))}
            {labels.map((l) => (
              <text key={l.at} x={x(iso(l.at))} y={H - 8} textAnchor="middle" fill="var(--faint)" className="tabular-nums">
                {l.text}
              </text>
            ))}
            <path d={`${line} L${end[0].toFixed(1)},${base} L${pts[0][0].toFixed(1)},${base} Z`} fill="url(#trend-fill)" />
            <path d={line} fill="none" stroke="hsl(var(--foreground))" strokeWidth={2} />
            {pts.slice(0, -1).map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r={compact ? 2.6 : 3.2} fill="hsl(var(--card))" stroke="hsl(var(--foreground))" strokeWidth={1.5} />
            ))}
            {lastOut && <circle cx={end[0]} cy={end[1]} r={11} fill="var(--halo)" />}
            <circle cx={end[0]} cy={end[1]} r={5} fill={lastOut ? "var(--out)" : "hsl(var(--foreground))"} stroke="hsl(var(--card))" strokeWidth={2.5} />
            {P.length > 2 && (
              <text x={pts[0][0] + 8} y={pts[0][1] + 20} fill="var(--faint)" className="tabular-nums">
                {first.converted ? first.y : first.value}
              </text>
            )}
            <text x={end[0] - 10} y={end[1] - 14} textAnchor="end" className="fill-foreground text-[13px] font-semibold tabular-nums">
              {last.value}
            </text>
            {a && (
              <>
                <line x1={x(a.date)} x2={x(a.date)} y1={M.t - 6} y2={base} stroke="var(--faint)" strokeDasharray="2 3" />
                <circle cx={x(a.date)} cy={y(a.y)} r={8} fill="none" stroke="hsl(var(--foreground))" strokeWidth={1.5} />
              </>
            )}
            <rect
              x={0}
              y={0}
              width={W}
              height={H}
              fill="transparent"
              className="cursor-crosshair"
              onPointerDown={(e) => setActive(nearest(e.clientX, e.currentTarget.ownerSVGElement!))}
              onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget.ownerSVGElement!))}
              onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
            />
          </svg>
        )}
        {a && (
          <div
            ref={tip}
            className="pointer-events-none absolute z-10 min-w-[170px] max-w-[260px] rounded-[14px] bg-card px-3 py-2 text-[13px] shadow-[0_6px_20px_rgba(0,0,0,.1),inset_0_0_0_1px_var(--edge)]"
            style={{ left: tipLeft, top: Math.max(0, y(a.y) - 72) }}
          >
            <div className="text-faint">{formatDate(a.date)}</div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <b className="text-[15px] font-semibold tabular-nums">{a.converted ? a.y : a.value}</b>
              <span className="text-muted-foreground">{a.converted ? series.unit : a.unit}</span>
              {isOutOfRange(a.flag) ? (
                <OutChip className="h-6 text-[12.5px]">{flagWord(a.flag)}</OutChip>
              ) : (
                a.flag === "normal" && <span className="text-[12.5px] text-in-text">In range</span>
              )}
            </div>
            {a.converted && (
              <div className="text-faint">
                Printed as {a.value} {a.unit}
              </div>
            )}
            <div className="text-faint">{a.source}</div>
            {medicines.length > 0 && (
              <div className="mt-1.5 border-t border-border pt-1.5 text-muted-foreground">
                {(() => {
                  const on = onIn(active!);
                  return on.length ? `Prescribed then: ${on.map((s) => `${s.name} ${s.dose}`).join(", ")}` : "No medicines prescribed then";
                })()}
              </div>
            )}
          </div>
        )}
      </div>
      {width > 0 && <MedicineLane spans={medicines} axis={axis} today={today} />}
    </div>
  );
}

/** Each medicine's courses as capsules on the chart's time axis, from the prescriptions only. */
function MedicineLane({ spans, axis, today }: { spans: MedicineSpan[]; axis: Axis; today: string }) {
  const endOf = (s: MedicineSpan) => s.end ?? (s.ongoing ? today : s.start);
  const shown = spans.filter((s) => time(endOf(s)) >= axis.t0 && time(s.start) < axis.t1);
  if (!shown.length) return null;
  const names = [...new Set(shown.map((s) => s.name))];
  const capH = axis.compact ? 24 : 26, rowH = axis.compact ? 30 : 34;
  const H = names.length * rowH;
  const clip = (d: string) => Math.min(axis.right, Math.max(axis.left, axis.x(d)));
  const described = names
    .map((n) => {
      const segs = shown.filter((s) => s.name === n);
      const until = (s: MedicineSpan) => (s.end ? ` to ${monthYear(s.end)}` : s.ongoing ? ", ongoing" : "");
      return `${n} ${segs.map((s, k) => `${k ? "then " : ""}${s.dose} from ${monthYear(s.start)}${until(s)}`).join(", ")}`;
    })
    .join("; ");
  return (
    <figure className="mt-2.5">
      <svg width={axis.width} height={H} viewBox={`0 0 ${axis.width} ${H}`} className="block overflow-visible" role="img" aria-label={`Medicines from your prescriptions: ${described}.`}>
        {names.map((n, i) => {
          const segs = shown.filter((s) => s.name === n);
          const top = i * rowH;
          const x0 = clip(segs[0].start), x1 = Math.max(x0 + capH, clip(endOf(segs.at(-1)!)));
          const label = axis.compact
            ? n.split(" ")[0]
            : segs.map((s, k) => (k ? `${s.dose} from ${monthYear(s.start)}` : `${n} ${s.dose}`)).join(", then ");
          // Inside the capsule when it fits; otherwise beside it, on whichever side has room.
          const textW = label.length * (axis.compact ? 6.4 : 6.9);
          const inside = textW + 24 <= x1 - x0;
          const after = x1 + 8 + textW <= axis.width;
          return (
            <g key={n}>
              <rect x={x0} y={top} width={x1 - x0} height={capH} rx={capH / 2} fill="color-mix(in srgb, hsl(var(--foreground)) 7%, transparent)">
                <title>{medicineTitle(segs[0])}</title>
              </rect>
              {segs.slice(1).map((s) => {
                const sx = clip(s.start);
                return (
                  <rect key={s.start + s.dose} x={sx} y={top} width={Math.max(capH, x1 - sx)} height={capH} rx={capH / 2} fill="color-mix(in srgb, hsl(var(--foreground)) 9%, transparent)">
                    <title>{medicineTitle(s)}</title>
                  </rect>
                );
              })}
              <text
                x={inside ? x0 + 12 : after ? x1 + 8 : x0 - 8}
                y={top + capH / 2 + 4.5}
                textAnchor={inside || after ? "start" : "end"}
                className="pointer-events-none fill-muted-foreground text-[12.5px] font-medium"
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-[13px] text-faint">
        <span className="max-sm:hidden">Medicines from your prescriptions, on the same dates. </span>
        This shows what you were prescribed, not what caused a change.
      </figcaption>
    </figure>
  );
}
