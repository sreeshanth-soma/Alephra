"use client";

import { useEffect, useState } from "react";

/**
 * Words that depend on the viewer's clock: today's date, the time of day, "Tomorrow". The server doesn't know the
 * viewer's time zone, so the first render uses India's (where most people using Alephra are) on both sides, and the
 * page switches to the viewer's own zone once it has loaded. For someone in India nothing changes.
 */
const FIRST_ZONE = "Asia/Kolkata";

function useClock(serverNow: string) {
  const [clock, setClock] = useState<{ now: Date; zone?: string }>({ now: new Date(serverNow), zone: FIRST_ZONE });
  useEffect(() => setClock({ now: new Date(), zone: undefined }), []);
  return clock;
}

const fmt = (zone: string | undefined, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: zone });
const dayIn = (d: Date, zone: string | undefined) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(d);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

/** "Friday, 18 December". */
export function Today({ serverNow, className }: { serverNow: string; className?: string }) {
  const { now, zone } = useClock(serverNow);
  return (
    <p className={className}>
      {fmt(zone, { weekday: "long" }).format(now)}, {fmt(zone, { day: "numeric", month: "long" }).format(now)}
    </p>
  );
}

/** "Good evening, Meera." */
export function Greeting({ serverNow, name }: { serverNow: string; name: string | null }) {
  const { now, zone } = useClock(serverNow);
  const hour = Number(fmt(zone, { hour: "numeric", hourCycle: "h23" }).format(now));
  const part = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : "evening";
  return <>{`Good ${part}${name ? `, ${name}` : ""}.`}</>;
}

/**
 * When something is coming up, in two lines: the day ("Today", "Tomorrow", "Fri 18 Dec") and the time. Reminders
 * and calendar appointments are instants (`at`); care plan appointments are the date and time the user typed.
 */
export function When({ serverNow, at, date, time }: { serverNow: string; at?: string; date?: string; time?: string }) {
  const { now, zone } = useClock(serverNow);
  const instant = at ? new Date(at) : null;
  const day = instant ? dayIn(instant, zone) : date!;
  const ahead = daysBetween(dayIn(now, zone), day);
  const dayWords =
    ahead === 0
      ? "Today"
      : ahead === 1
        ? "Tomorrow"
        : fmt(instant ? zone : "UTC", { weekday: "short", day: "numeric", month: "short" }).format(instant ?? new Date(`${day}T00:00:00Z`));
  const timeWords = instant ? fmt(zone, { hour: "numeric", minute: "2-digit", hour12: true }).format(instant) : time;
  return (
    <>
      <span className="block font-medium">{dayWords}</span>
      {timeWords && <span className="block text-[13px] text-faint">{timeWords}</span>}
    </>
  );
}
