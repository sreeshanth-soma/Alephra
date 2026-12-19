// Measured by you: the vitals you log, one row per kind, beside the results you typed in. Vitals have no range
// printed by a lab, so a row shows the latest value and its trend, never a status.
import type { CareVital } from "@/lib/care/load";
import { formatDate, plural } from "@/lib/reports/format";
import type { BoardRow } from "./home-board";

type Kind = { slug: string; name: string; search: string; unit: string; values: (v: CareVital) => number[] | null; text: (ys: number[]) => string };

const one = (n: number | null) => (n === null ? null : [n]);

const KINDS: Kind[] = [
  {
    slug: "vital-bp",
    name: "Blood pressure",
    search: "blood pressure bp systolic diastolic",
    unit: "mmHg",
    values: (v) => (v.systolic !== null && v.diastolic !== null ? [v.systolic, v.diastolic] : null),
    text: ([s, d]) => `${s}/${d}`,
  },
  { slug: "vital-pulse", name: "Pulse", search: "pulse heart rate", unit: "bpm", values: (v) => [v.heartRate], text: ([n]) => String(n) },
  { slug: "vital-spo2", name: "SpO2", search: "spo2 oxygen saturation", unit: "%", values: (v) => [v.spo2], text: ([n]) => String(n) },
  { slug: "vital-weight", name: "Weight", search: "weight", unit: "kg", values: (v) => one(v.weight), text: ([n]) => String(n) },
  { slug: "vital-temp", name: "Temperature", search: "temperature fever", unit: "°C", values: (v) => one(v.temperature), text: ([n]) => String(n) },
];

const time = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** The last ten entries as thin lines (two for blood pressure) on one scale. Decorative: the row gives the value. */
function VitalSpark({ points, width = 84, height = 28 }: { points: { date: string; ys: number[] }[]; width?: number; height?: number }) {
  const ps = points.slice(-10);
  if (new Set(ps.map((p) => p.date)).size < 2) return <span className="text-[12.5px] text-faint">{plural(points.length, "entry", "entries")}</span>;
  const all = ps.flatMap((p) => p.ys);
  let lo = Math.min(...all), hi = Math.max(...all);
  const pad = (hi - lo) * 0.12 || 1;
  lo -= pad;
  hi += pad;
  const t0 = time(ps[0].date), t1 = time(ps.at(-1)!.date);
  const x = (d: string) => 3 + ((time(d) - t0) / (t1 - t0 || 1)) * (width - 7);
  const y = (v: number) => height - 2 - ((v - lo) / (hi - lo)) * (height - 4);
  const last = ps.at(-1)!;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block flex-none overflow-visible">
      {last.ys.map((_, k) => (
        <g key={k}>
          <polyline
            points={ps.map((p) => `${x(p.date)},${y(p.ys[k])}`).join(" ")}
            fill="none"
            stroke="var(--faint)"
            strokeWidth={1.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx={x(last.date)} cy={y(last.ys[k])} r={3.2} fill="hsl(var(--muted-foreground))" />
        </g>
      ))}
    </svg>
  );
}

/** One row per kind of vital with at least one entry, oldest entries first in `vitals`. */
export function vitalRows(vitals: CareVital[]): BoardRow[] {
  return KINDS.flatMap((k) => {
    const points = vitals.flatMap((v) => {
      const ys = k.values(v);
      return ys ? [{ date: v.date, ys }] : [];
    });
    if (!points.length) return [];
    const last = points.at(-1)!;
    return [
      {
        slug: k.slug,
        search: `${k.search} measured by you`,
        state: "none" as const,
        date: last.date,
        row: (
          <div className="relative -mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-[13px] before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-border sm:grid-cols-[minmax(0,1fr)_84px_auto_128px] sm:gap-4">
            <span className="min-w-0">
              <span className="block font-medium">{k.name}</span>
              <span className="block text-[13px] text-faint">{formatDate(last.date)}</span>
            </span>
            <span className="hidden justify-self-center sm:block">
              <VitalSpark points={points} />
            </span>
            <span className="whitespace-nowrap text-right text-[17px] tracking-[-0.02em] tabular-nums sm:text-[18px]">
              {k.text(last.ys)}
              <small className="ml-[3px] text-xs tracking-normal text-faint">{k.unit}</small>
            </span>
            <span className="hidden sm:block" />
          </div>
        ),
      },
    ];
  });
}
