import type { ResultPoint } from "@/lib/reports/results";
import { flagWord, formatDate, isNumeric, isOutOfRange, parseRange } from "@/lib/reports/format";
import { changeSinceFirst, rangeWords, streak, type Series } from "@/lib/reports/series";
import { sameUnit } from "@/lib/reports/units";
import { InWord, OldChip, OutChip } from "@/components/ui/status";
import { cn } from "@/lib/utils";
import { smoothPath } from "./smooth";

/** Where the ruler starts and ends: the range with room either side, and always the value. */
function domain(v: number, r: { lo: number | null; hi: number | null }): [number, number] {
  let lo: number, hi: number;
  if (r.lo != null && r.hi != null) {
    const span = r.hi - r.lo || Math.abs(r.hi) || 1;
    lo = Math.min(r.lo - span * 0.45, v - span * 0.3);
    hi = Math.max(r.hi + span * 0.45, v + span * 0.3);
  } else if (r.hi != null) {
    lo = 0;
    hi = Math.max(r.hi * 1.35, v * 1.15);
  } else {
    lo = Math.min(r.lo! * 0.7, v * 0.85);
    hi = Math.max(r.lo! * 1.35, v * 1.15);
  }
  if (v >= 0 && (r.lo ?? 0) >= 0) lo = Math.max(0, lo);
  return [lo, hi];
}

/**
 * The latest value on the lab's range: grey outside it, green inside, the side the value is on tinted red when it's
 * outside. Decorative: the sentence under it says the same in words.
 */
function Capsule({ value, range, flag }: { value: string; range: string; flag: string }) {
  const r = parseRange(range);
  if (!r || !isNumeric(value)) return null;
  const v = Number(value);
  const [lo, hi] = domain(v, r);
  if (!(hi > lo)) return null;
  const at = (x: number) => Math.min(100, Math.max(0, ((x - lo) / (hi - lo)) * 100));
  const a = r.lo != null ? at(r.lo) : 0, b = r.hi != null ? at(r.hi) : 100;
  const out = isOutOfRange(flag);
  const side = out ? (r.hi != null && v > r.hi ? "above" : "below") : null;
  const pos = at(v);
  // The bounds as the lab printed them ("0.50", not 0.5).
  const printed = range.match(/\d+(?:\.\d+)?/g) ?? [];
  return (
    <div className="relative mt-5 h-[92px] sm:mt-[22px] sm:h-[100px]" aria-hidden>
      <span
        className="absolute top-0 -translate-x-1/2 whitespace-nowrap rounded-[10px] bg-pill px-[11px] py-1.5 text-sm font-semibold leading-tight text-pill-on tabular-nums after:absolute after:-bottom-1 after:left-1/2 after:h-[9px] after:w-[9px] after:-translate-x-1/2 after:rotate-45 after:rounded-[2px] after:bg-pill after:content-['']"
        style={{ left: `${Math.min(94, Math.max(6, pos))}%` }}
      >
        {value}
      </span>
      <div className="absolute inset-x-0 top-10 flex h-3.5 gap-[3px] sm:top-[46px] [&>span]:h-full [&>span]:rounded-full">
        {a > 0 && <span className={side === "below" ? "bg-[color-mix(in_srgb,var(--out)_22%,transparent)]" : "bg-sunk"} style={{ width: `${a}%` }} />}
        <span className="bg-in-soft" style={{ width: `${b - a}%` }} />
        {b < 100 && <span className={cn("flex-1", side === "above" ? "bg-[color-mix(in_srgb,var(--out)_22%,transparent)]" : "bg-sunk")} />}
      </div>
      <span
        className="absolute top-[47px] h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full sm:top-[53px]"
        style={{
          left: `${pos}%`,
          background: out ? "var(--out)" : flag === "normal" ? "var(--in)" : "hsl(var(--foreground))",
          boxShadow: `0 0 0 4px hsl(var(--card))${out ? ", 0 0 0 10px var(--halo)" : ""}`,
        }}
      />
      <div className="absolute inset-x-0 top-16 text-[12.5px] text-faint tabular-nums sm:top-[70px] [&>span]:absolute [&>span]:-translate-x-1/2 [&>span]:whitespace-nowrap">
        {r.lo != null && <span style={{ left: `${a}%` }}>{printed[0]}</span>}
        <span className="text-in-text" style={{ left: `${(a + b) / 2}%` }}>
          In range
        </span>
        {r.hi != null && <span style={{ left: `${b}%` }}>{printed[r.lo != null ? 1 : 0]}</span>}
      </div>
    </div>
  );
}

/**
 * The latest result, large, on its range, with the range and the previous result in words. A result outside its
 * range from over a year ago gets the grey chip, as on Results, and says so.
 */
export function LatestTile({ points, old = false, className }: { points: ResultPoint[]; old?: boolean; className?: string }) {
  const last = points.at(-1)!, prev = points.at(-2);
  const out = isOutOfRange(last.flag);
  const range = last.refRange.trim();
  const numeric = isNumeric(last.value);
  const unit = last.unit ? ` ${last.unit}` : "";
  return (
    <section id="latest" aria-label="Latest result" className={cn("tile scroll-mt-24 p-5 sm:px-8 sm:py-[30px]", className)}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[15px] text-muted-foreground">
          Latest, {formatDate(last.date)}
          {last.source && `, ${last.source}`}
        </h2>
        {out ? (
          old ? <OldChip>{flagWord(last.flag)}</OldChip> : <OutChip>{flagWord(last.flag)}</OutChip>
        ) : (
          last.flag === "normal" && <InWord className="pt-0.5 text-sm">In range</InWord>
        )}
      </div>
      <p className="mt-3.5 flex flex-wrap items-baseline gap-x-1.5 sm:mt-[18px]">
        <span
          className={cn(
            "font-light tracking-[-0.05em] tabular-nums",
            last.value.length > 7 ? "text-[48px] sm:text-[64px]" : "text-[84px] sm:text-[132px]",
            // After the sizes: tailwind-merge drops a line height that comes before a font size.
            "leading-[0.9]",
            !numeric && "tracking-[-0.03em]",
          )}
        >
          {last.value}
        </span>
        {last.unit && <span className="text-lg tracking-[-0.01em] text-muted-foreground">{last.unit}</span>}
      </p>
      <Capsule value={last.value} range={range} flag={last.flag} />
      <p className={cn("text-[14.5px] text-muted-foreground", !parseRange(range) || !numeric ? "mt-4" : "")}>
        {!range
          ? "No range was printed with this result."
          : parseRange(range) && numeric
            ? `The lab's range is ${rangeWords(range)}${unit}.`
            : `The lab's expected result is ${range}${unit}.`}
        {prev && (
          <>
            {" "}
            Your previous result was {prev.value}
            {!sameUnit(prev.unit, last.unit) && prev.unit ? ` ${prev.unit}` : ""}, on {formatDate(prev.date)}.
          </>
        )}
        {old && " This result is over a year old."}
        {!last.dateIsPrinted && " No date was printed on the report, so this is the day it was saved."}
      </p>
    </section>
  );
}

/**
 * The change since the first result in the same unit, and the streak: "Higher than the test before, 12 times in a
 * row". Red only when the latest result is outside its range and the streak is moving further from it.
 */
export function SinceTile({ series, id, className }: { series: Series; id: string; className?: string }) {
  const P = series.points, first = P[0], last = P.at(-1)!;
  const s = streak(series)!;
  const away = (s.dir === "up" && last.flag === "high") || (s.dir === "down" && last.flag === "low");
  const words =
    s.dir === "same"
      ? "Same as the test before"
      : `${s.dir === "up" ? "Higher" : "Lower"} than the test before${s.count > 1 ? `, ${s.count} times in a row` : ""}`;

  // The line: every result, spaced by date, scaled to its own spread.
  const W = 314, H = 96, t = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const t0 = t(first.date), t1 = t(last.date) || t0 + 1;
  const ys = P.map((p) => p.y), mn = Math.min(...ys), mx = Math.max(...ys);
  const pts = P.map((p): [number, number] => [6 + ((t(p.date) - t0) / (t1 - t0 || 1)) * (W - 12), 8 + (1 - (p.y - mn) / (mx - mn || 1)) * (H - 16)]);
  const d = smoothPath(pts);
  const L = pts.at(-1)!, F = pts[0];
  const ink = away ? "var(--out)" : "hsl(var(--foreground))";

  return (
    <section aria-label={`Since ${first.date.slice(0, 4)}`} className={cn("tile flex flex-col p-5 sm:px-[26px] sm:py-6", className)}>
      <h2 className="text-base font-medium tracking-[-0.012em]">Since {first.date.slice(0, 4)}</h2>
      <p className={cn("text-[14.5px]", away ? "text-out-text" : "text-muted-foreground")}>{words}</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="my-3.5 block h-auto w-full overflow-visible sm:mb-[18px] sm:mt-auto" aria-hidden>
        <defs>
          <linearGradient id={`since-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={ink} stopOpacity={0.14} />
            <stop offset="1" stopColor={ink} stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={`${d} L${L[0].toFixed(1)},${H} L${F[0].toFixed(1)},${H} Z`} fill={`url(#since-${id})`} />
        <path d={d} fill="none" stroke={ink} strokeWidth={2} />
        <circle cx={F[0]} cy={F[1]} r={3.5} fill="hsl(var(--card))" stroke={ink} strokeWidth={1.8} />
        {away && <circle cx={L[0]} cy={L[1]} r={9} fill="var(--halo)" />}
        <circle cx={L[0]} cy={L[1]} r={4.5} fill={ink} stroke="hsl(var(--card))" strokeWidth={2} />
      </svg>
      <p>
        <span className="text-[52px] font-light leading-[0.9] tracking-[-0.05em] tabular-nums sm:text-[60px]">{changeSinceFirst(series)}</span>
        {series.unit && <span className="ml-1.5 text-[15px] text-muted-foreground">{series.unit}</span>}
      </p>
      <p className="mt-2 text-[13.5px] text-faint">
        since {first.converted ? `${Number(first.y.toPrecision(4))} ${series.unit}, printed as ${first.value} ${first.unit},` : first.value} on{" "}
        {formatDate(first.date)}
      </p>
    </section>
  );
}
