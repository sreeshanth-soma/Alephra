"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { BODY_EVENT, BODY_KEY, readBody, type Lit, type Sex } from "@/lib/body/model";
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

/** "deciding" until the page knows whether this device loads the body by itself; "waiting" for a tap when it doesn't. */
type Status = "deciding" | "waiting" | "loading" | "ready" | "failed" | "no-webgl";

/**
 * The 3D body: the systems in `lit` glow, each with a label. Dragging turns it; tapping an organ calls `onPick` with
 * the mesh's name. three.js and the model load after the page has drawn.
 */
export function BodyFigure({ lit, onPick, className }: { lit: Lit[]; onPick: (mesh: string) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<BodyView | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const wide = useWide();
  const sex = useSex();
  const { resolvedTheme } = useTheme();
  const [status, setStatus] = useState<Status>("deciding");
  const [made, setMade] = useState(false);
  const floorId = useId();
  const litKey = lit.map((l) => `${l.key}:${l.tone}`).join(",");

  useEffect(() => {
    setStatus(startsShown() ? "loading" : "waiting");
  }, []);

  // three.js comes in its own chunk once the browser is idle, so it never holds up the page.
  useEffect(() => {
    if (status !== "loading" || view.current) return;
    let gone = false;
    const start = () =>
      import("@/lib/body/view")
        .then(({ BodyView }) => {
          if (gone || !box.current) return;
          try {
            view.current = new BodyView((mesh) => pick.current(mesh));
          } catch {
            return setStatus("no-webgl");
          }
          box.current.prepend(view.current.canvas);
          setMade(true);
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

  useEffect(() => {
    const v = view.current, el = box.current;
    if (!made || !v || !el) return;
    let gone = false;
    const css = getComputedStyle(el);
    const tone = { out: css.getPropertyValue("--glow-out"), old: css.getPropertyValue("--old"), in: css.getPropertyValue("--glow-in") };
    v.show(el, wide ? "desk" : "phone", sex, resolvedTheme === "dark", lit.map((l) => ({ organ: l.organ, tone: tone[l.tone].trim() })))
      .then(() => !gone && setStatus("ready"))
      .catch(() => !gone && setStatus("failed"));
    return () => {
      gone = true;
    };
    // litKey stands for lit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [made, wide, sex, resolvedTheme, litKey]);

  useEffect(() => {
    const el = box.current;
    if (!made || !el) return;
    const ro = new ResizeObserver(() => view.current?.resize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [made]);

  useEffect(() => () => view.current?.dispose(), []);

  const label = lit.length ? `${lit.map((l) => `${l.name}: ${l.count}`).join(". ")}.` : "No body system is lit.";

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

  return (
    <div className={cn("relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[var(--figcard-a)] to-[var(--figcard-b)] px-3 pb-3 pt-4 shadow-tile lg:rounded-[32px] lg:px-[22px] lg:pb-5 lg:pt-6", className)}>
      <div className="hidden items-baseline justify-between px-1 lg:flex">
        <span className="font-medium">Your body</span>
        <span className="text-[13.5px] text-faint">Tap an organ, or pick below</span>
      </div>
      <div
        ref={box}
        role="img"
        aria-label={`3D body. ${label} Drag to turn it, or tap an organ to see its results.`}
        className="body-box relative h-[330px] w-full sm:h-[420px] lg:h-[min(760px,calc(100vh-150px))]"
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
          {lit.map((l) => (
            <g key={`${l.key}:${l.tone}`} className="body-lead">
              <line x1={0} y1={0} x2={0} y2={0} stroke="var(--faint)" strokeWidth={0.8} strokeDasharray="2 3" />
              <circle r={2.6} cx={-9} cy={-9} fill="hsl(var(--foreground))" />
            </g>
          ))}
        </svg>
        {lit.map((l) => (
          <div
            key={`${l.key}:${l.tone}`}
            className="body-tag pointer-events-none absolute right-0 min-w-[150px] -translate-y-1/2 rounded-2xl bg-[var(--tag)] px-3.5 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,.08),inset_0_0_0_1px_var(--edge)] backdrop-blur-[10px]"
            style={{ top: "50%", visibility: "hidden" }}
          >
            <b className="block text-sm font-semibold">{l.name}</b>
            <span className="whitespace-nowrap text-[13px] text-muted-foreground">{l.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
