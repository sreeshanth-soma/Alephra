"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { X } from "lucide-react";
import { BODY_EVENT, BODY_KEY, ORGAN_OF_MESH, readBody, type BodyOrgan, type OrganState, type Sex, type Tone } from "@/lib/body/model";
import type { SystemKey } from "@/lib/reports/systems";
import type { BodyView } from "@/lib/body/view";
import { cn } from "@/lib/utils";

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
}

/** The body choice from the account menu, kept in this browser. */
function useSex() {
  const [sex, setSex] = useState<Sex>("f");
  useEffect(() => {
    setSex(readBody());
    const changed = () => setSex(readBody());
    const stored = (e: StorageEvent) => e.key === BODY_KEY && changed();
    window.addEventListener(BODY_EVENT, changed);
    window.addEventListener("storage", stored);
    return () => {
      window.removeEventListener(BODY_EVENT, changed);
      window.removeEventListener("storage", stored);
    };
  }, []);
  return sex;
}

/** Small screens, Save-Data and low-memory phones get the chips, with the body one tap away. */
function startsShown() {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return !(nav.connection?.saveData || (nav.deviceMemory !== undefined && nav.deviceMemory < 4) || window.innerWidth < 360);
}

/**
 * The drawing outlives Home: going to another page and back re-attaches it instead of loading three.js, the model
 * and a new WebGL context again. One per tab.
 */
let kept: BodyView | null = null;

/** "deciding" until the page knows whether this device loads the body by itself; "waiting" for a tap when it doesn't. */
type Status = "deciding" | "waiting" | "loading" | "ready" | "failed" | "no-webgl";

/** A system that isn't one organ: a chip under the body instead. */
export type LooseSystem = { key: SystemKey; name: string; tone: Tone; words: string };

const TONE_VAR: Record<Tone, string> = { out: "--glow-out", old: "--old", in: "--glow-in", plain: "" };
const DOT: Record<Tone, string> = { out: "bg-out", old: "bg-old", in: "bg-in", plain: "bg-faint" };

/** The label that follows the mouse, or shows for a moment where an organ with no tests was tapped. */
type Pointer = { organ: BodyOrgan; x: number; y: number };

/**
 * The 3D body. Every organ shows its state: red when a latest result is outside range, green when all are in range,
 * grey when one was outside range over a year ago. Pointing at an organ names it; tapping one selects its system
 * (`onSelect`), which lights it, turns the body towards it and fades the rest. Tapping it again, or empty space,
 * clears the selection. Organs with no tests say so. three.js and the model load after the page has drawn.
 */
export function BodyFigure({
  organs,
  loose,
  selected,
  onSelect,
  className,
}: {
  organs: OrganState[];
  loose: LooseSystem[];
  /** The system shown, if one is. */
  selected: SystemKey | null;
  onSelect: (key: SystemKey | null) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<BodyView | null>(null);
  const wide = useWide();
  const sex = useSex();
  const { resolvedTheme } = useTheme();
  const [status, setStatus] = useState<Status>("deciding");
  const [made, setMade] = useState(false);
  const [pointer, setPointer] = useState<Pointer | null>(null);
  const [told, setTold] = useState<Pointer | null>(null);
  const floorId = useId();

  const stateOf = (organ: BodyOrgan) => organs.find((o) => o.organ === organ)!;
  const selectedOrgan = organs.find((o) => o.key && o.key === selected)?.organ ?? null;
  const selectedName = selected ? (organs.find((o) => o.key === selected)?.name ?? loose.find((l) => l.key === selected)?.name ?? "") : "";
  // Labels: the selected organ's, or else each organ with results outside range, as many as fit.
  const tagged = selectedOrgan ? [stateOf(selectedOrgan)] : selected ? [] : organs.filter((o) => o.tone === "out").slice(0, wide ? 4 : 2);
  const thyroid = stateOf("thyroid");
  const looksKey = organs.map((o) => `${o.organ}:${o.tone}`).join(",");
  const taggedKey = tagged.map((o) => o.organ).join(",");

  // Taps and pointing go to the latest props; the view is kept between visits, so it reads them through a ref.
  const latest = useRef({ organs, selected, selectedOrgan, onSelect });
  latest.current = { organs, selected, selectedOrgan, onSelect };
  const choose = (organ: BodyOrgan | null, x: number, y: number) => {
    const { organs, selected, onSelect } = latest.current;
    if (!organ) return onSelect(null);
    const o = organs.find((s) => s.organ === organ)!;
    if (!o.key) {
      // Nothing to show: say so where it was tapped, for a moment.
      setTold({ organ, x, y });
      return;
    }
    onSelect(o.key === selected ? null : o.key);
  };

  useEffect(() => {
    setStatus(kept || startsShown() ? "loading" : "waiting");
  }, []);

  useEffect(() => {
    if (!told) return;
    const t = window.setTimeout(() => setTold(null), 2600);
    return () => window.clearTimeout(t);
  }, [told]);

  // three.js comes in its own chunk once the browser is idle, so it never holds up the page.
  useEffect(() => {
    if (status !== "loading" || view.current) return;
    let gone = false;
    const attach = (v: BodyView) => {
      if (gone || !box.current) return;
      view.current = kept = v;
      box.current.prepend(v.canvas);
      setMade(true);
    };
    if (kept) {
      attach(kept);
      return;
    }
    const start = () =>
      import("@/lib/body/view")
        .then(({ BodyView }) => {
          if (gone) return;
          try {
            attach(new BodyView());
          } catch {
            setStatus("no-webgl");
          }
        })
        .catch(() => !gone && setStatus("failed"));
    const idle = "requestIdleCallback" in window;
    const id = idle ? window.requestIdleCallback(start, { timeout: 1500 }) : window.setTimeout(start, 300);
    return () => {
      gone = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [status]);

  // The view's taps and pointing, while this page shows it.
  useEffect(() => {
    const v = view.current;
    if (!made || !v) return;
    v.handlers = {
      pick: (mesh, onBody, x, y) => {
        setPointer(null);
        setTold(null);
        if (mesh) choose(ORGAN_OF_MESH[mesh], x, y);
        else if (!onBody && latest.current.selected) choose(null, x, y);
      },
      hover: (mesh, x, y) => setPointer(mesh ? { organ: ORGAN_OF_MESH[mesh], x, y } : null),
    };
    return () => {
      v.handlers = { pick: () => {}, hover: () => {} };
    };
    // choose reads the latest props through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [made]);

  useEffect(() => {
    const v = view.current, el = box.current;
    if (!made || !v || !el) return;
    let gone = false;
    const css = getComputedStyle(el);
    const color = (t: Tone | null) => (t && TONE_VAR[t] ? css.getPropertyValue(TONE_VAR[t]).trim() : null);
    const looks = organs.map((o) => ({ organ: o.organ, color: color(o.tone), glow: o.tone === "out" }));
    v.show(el, wide ? "desk" : "phone", sex, resolvedTheme === "dark", looks, selectedOrgan, tagged.map((o) => o.organ))
      .then(() => {
        if (gone) return;
        setStatus("ready");
        v.focus(selectedOrgan);
      })
      .catch(() => !gone && setStatus("failed"));
    return () => {
      gone = true;
    };
    // The keys stand for organs and tagged.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [made, wide, sex, resolvedTheme, looksKey, selectedOrgan, taggedKey]);

  useEffect(() => {
    const el = box.current;
    if (!made || !el) return;
    const ro = new ResizeObserver(() => view.current?.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [made]);

  // Leaving Home keeps the drawing for next time; it only leaves the page.
  useEffect(
    () => () => {
      view.current?.canvas.remove();
    },
    [],
  );

  // The canvas is the picture; the dot and chips around it are buttons.
  const described = organs.filter((o) => o.key).map((o) => `${o.name}: ${o.words}`);
  useEffect(() => {
    const c = view.current?.canvas;
    if (!made || !c) return;
    c.setAttribute("role", "img");
    c.setAttribute(
      "aria-label",
      `3D body. ${described.length ? `${described.join(". ")}.` : "No results tied to an organ yet."} Drag to turn it, or tap an organ to see its results.`,
    );
  });

  if (status === "waiting")
    return (
      <div className={cn("flex justify-center", className)}>
        <button
          type="button"
          onClick={() => setStatus("loading")}
          className="inline-flex h-11 items-center rounded-full bg-surface-2 px-5 text-sm font-medium hover:bg-line-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Show the 3D body
        </button>
      </div>
    );
  if (status === "no-webgl") return null;

  const floating = told ?? pointer;
  const floatingState = floating && stateOf(floating.organ);

  return (
    <div className={cn("relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[var(--figcard-a)] to-[var(--figcard-b)] px-3 pb-3 pt-4 shadow-tile lg:rounded-[32px] lg:px-[22px] lg:pb-5 lg:pt-6", className)}>
      <div className="flex min-h-9 items-center justify-between gap-3 px-1 max-lg:absolute max-lg:inset-x-3 max-lg:top-3 max-lg:z-10 max-lg:min-h-0">
        <span className="font-medium max-lg:sr-only">{selected ? selectedName : "Your body"}</span>
        {selected ? (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-pill px-3.5 text-[13.5px] font-medium text-pill-on hover:bg-pill-on hover:text-pill-on-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            Show all
          </button>
        ) : (
          <span className="text-[13.5px] text-faint max-lg:hidden">Point at an organ, or tap one</span>
        )}
      </div>
      <div
        ref={box}
        // While one organ is pointed at, its label stands in for the others.
        className={cn(
          "body-box relative h-[330px] w-full sm:h-[420px] lg:h-[min(700px,calc(100vh-var(--bar)-170px))]",
          "[&_.body-lead]:transition-opacity [&_.body-tag]:transition-opacity",
          (pointer || told) && "[&_.body-lead]:opacity-0 [&_.body-tag]:opacity-0",
        )}
      >
        {status !== "ready" && (
          <div className="absolute inset-0 grid place-items-center text-center text-[13px] text-faint">
            {status === "failed" ? (
              <span>
                The 3D body didn&apos;t load.{" "}
                <button type="button" onClick={() => window.location.reload()} className="underline underline-offset-[3px] hover:text-foreground">
                  Reload the page
                </button>
              </span>
            ) : (
              "Loading the 3D body"
            )}
          </div>
        )}
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <defs>
            <radialGradient id={floorId}>
              <stop offset="0" style={{ stopColor: "var(--fig-shadow)" }} />
              <stop offset="1" stopOpacity={0} style={{ stopColor: "var(--fig-shadow)" }} />
            </radialGradient>
          </defs>
          <ellipse className="body-floor" rx={0} ry={0} fill={`url(#${floorId})`} />
          {tagged.map((o) => (
            <g key={o.organ} className="body-lead">
              <line x1={0} y1={0} x2={0} y2={0} stroke="var(--faint)" strokeWidth={0.8} strokeDasharray="2 3" />
              <circle r={2.6} cx={-9} cy={-9} fill="hsl(var(--foreground))" />
            </g>
          ))}
        </svg>

        {/* The atlas has no thyroid: a dot at the base of the neck stands for it. */}
        {status === "ready" && (
          <button
            type="button"
            data-spot="thyroid"
            aria-label={`Thyroid: ${thyroid.words}`}
            aria-pressed={selected === "thyroid"}
            onClick={(e) => {
              const r = box.current!.getBoundingClientRect();
              choose("thyroid", e.clientX - r.left, e.clientY - r.top);
            }}
            onMouseEnter={(e) => {
              const r = box.current!.getBoundingClientRect();
              setPointer({ organ: "thyroid", x: e.clientX - r.left, y: e.clientY - r.top });
            }}
            onMouseLeave={() => setPointer(null)}
            className={cn(
              "group absolute z-[1] grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selectedOrgan && selectedOrgan !== "thyroid" && "opacity-40",
            )}
            style={{ visibility: "hidden" }}
          >
            <span
              className={cn(
                "block h-2.5 w-2.5 rounded-full ring-2 ring-[var(--figcard-a)] transition-transform group-hover:scale-125",
                thyroid.tone ? DOT[thyroid.tone] : "bg-line-strong",
                selected === "thyroid" && "scale-125",
              )}
            />
          </button>
        )}

        {tagged.map((o) => (
          <div
            key={o.organ}
            className="body-tag pointer-events-none absolute right-0 min-w-[150px] -translate-y-1/2 rounded-2xl bg-[var(--tag)] px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,.08),inset_0_0_0_1px_var(--edge)] backdrop-blur-[10px]"
            style={{ top: "50%", visibility: "hidden" }}
          >
            <b className="block text-sm font-semibold">{o.name}</b>
            <span className="whitespace-nowrap text-[13px] text-muted-foreground">{o.words}</span>
          </div>
        ))}

        {floating && floatingState && (
          <div
            role="status"
            className="pointer-events-none absolute z-20 max-w-[220px] rounded-2xl bg-[var(--tag)] px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,.1),inset_0_0_0_1px_var(--edge)] backdrop-blur-[10px]"
            style={{ left: Math.max(4, Math.min(floating.x + 14, (box.current?.offsetWidth ?? 0) - 224)), top: floating.y + 14 }}
          >
            {floatingState.key ? (
              <>
                <b className="block text-sm font-semibold">{floatingState.name}</b>
                <span className={cn("text-[13px]", floatingState.tone === "out" ? "text-out-text" : "text-muted-foreground")}>{floatingState.words}</span>
              </>
            ) : (
              <span className="text-[13px] text-muted-foreground">{floatingState.words}</span>
            )}
          </div>
        )}
      </div>

      {loose.length > 0 && (
        <div className="mt-2 border-t border-border px-1 pt-3 max-lg:hidden">
          <p className="text-[13px] text-faint">Not tied to one organ</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {loose.map((l) => (
              <button
                key={l.key}
                type="button"
                aria-pressed={selected === l.key}
                title={l.words}
                onClick={() => onSelect(selected === l.key ? null : l.key)}
                className={cn(
                  "inline-flex h-8 items-center gap-2 rounded-full px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected === l.key ? "bg-pill-on font-medium text-pill-on-ink" : "bg-surface-2 hover:bg-line-strong",
                )}
              >
                <span className={cn("h-1.5 w-1.5 flex-none rounded-full", DOT[l.tone])} aria-hidden />
                {l.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
