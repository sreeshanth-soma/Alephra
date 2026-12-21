"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatDate, plural } from "@/lib/reports/format";
import { AppointmentDialog } from "./appointments";
import { ReminderDialog } from "./reminders";
import { rowAction } from "./shared";

// The old Care page kept reminders and appointments only in the browser. They're listed here until each is added
// to the account or the user removes them.
const REMINDERS = "alephra.reminders";
const APPOINTMENTS = "alephra.appointments";

type OldReminder = { id: string; text: string; time?: string; done?: boolean };
type OldAppointment = { id: string; title: string; date?: string; time?: string };

function read<T>(key: string, valid: (v: any) => boolean): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter(valid) : [];
  } catch {
    return [];
  }
}

const isTime = (t: unknown) => typeof t === "string" && /^\d{2}:\d{2}$/.test(t);
const isDay = (d: unknown) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);

export function BrowserOnly() {
  const [reminders, setReminders] = useState<OldReminder[]>([]);
  const [appointments, setAppointments] = useState<OldAppointment[]>([]);
  const [adding, setAdding] = useState<{ kind: "reminder"; item: OldReminder } | { kind: "appointment"; item: OldAppointment } | null>(
    null,
  );

  useEffect(() => {
    setReminders(read<OldReminder>(REMINDERS, (r) => typeof r?.id === "string" && typeof r?.text === "string" && r.text.trim() !== ""));
    setAppointments(
      read<OldAppointment>(APPOINTMENTS, (a) => typeof a?.id === "string" && typeof a?.title === "string" && a.title.trim() !== ""),
    );
  }, []);

  function forget(kind: "reminder" | "appointment", id: string) {
    const key = kind === "reminder" ? REMINDERS : APPOINTMENTS;
    try {
      const all = JSON.parse(localStorage.getItem(key) ?? "[]");
      const rest = Array.isArray(all) ? all.filter((x: { id?: string }) => x?.id !== id) : [];
      if (rest.length) localStorage.setItem(key, JSON.stringify(rest));
      else localStorage.removeItem(key);
    } catch {}
    if (kind === "reminder") setReminders((r) => r.filter((x) => x.id !== id));
    else setAppointments((a) => a.filter((x) => x.id !== id));
  }

  function forgetAll() {
    localStorage.removeItem(REMINDERS);
    localStorage.removeItem(APPOINTMENTS);
    setReminders([]);
    setAppointments([]);
  }

  const count = reminders.length + appointments.length;
  if (!count) return null;

  return (
    <section aria-labelledby="browser-only-title" className="tile mb-3 px-5 pb-5 pt-5 sm:mb-5 sm:px-[26px] sm:pt-6">
      <h2 id="browser-only-title" className="text-base font-medium tracking-[-0.012em]">
        Saved only in this browser
      </h2>
      <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">
        Care used to keep reminders and appointments on this device only, so they didn&apos;t show on Home or on your other devices. Add
        the ones you still need to your account.
      </p>
      <ul className="mt-3">
        {reminders.map((r) => (
          <li key={r.id} className="flex items-center gap-4 border-t border-border py-2.5">
            <div className="min-w-0 flex-1 text-sm">
              <span className="font-medium">{r.text}</span>
              <span className="text-muted-foreground">
                {", reminder"}
                {r.time && isTime(r.time) && ` at ${r.time}`}
                {r.done && ", marked done"}
              </span>
            </div>
            <button type="button" className={rowAction()} onClick={() => setAdding({ kind: "reminder", item: r })}>
              Add to account
            </button>
          </li>
        ))}
        {appointments.map((a) => (
          <li key={a.id} className="flex items-center gap-4 border-t border-border py-2.5">
            <div className="min-w-0 flex-1 text-sm">
              <span className="font-medium">{a.title}</span>
              <span className="text-muted-foreground">
                {", appointment"}
                {isDay(a.date) && ` on ${formatDate(a.date!)}`}
                {a.time && isTime(a.time) && `, ${a.time}`}
              </span>
            </div>
            <button type="button" className={rowAction()} onClick={() => setAdding({ kind: "appointment", item: a })}>
              Add to account
            </button>
          </li>
        ))}
      </ul>

      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="mt-4">
            Remove from this browser
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {plural(count, "item")} from this browser?</DialogTitle>
            <DialogDescription>
              They aren&apos;t in your account, so they&apos;ll be gone for good. Anything you&apos;ve already added to your account stays.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button variant="destructive" onClick={forgetAll}>
                Remove
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {adding?.kind === "reminder" && (
        <ReminderDialog
          key={adding.item.id}
          open
          defaults={{ title: adding.item.text, time: isTime(adding.item.time) ? adding.item.time : undefined }}
          onOpenChange={(o) => !o && setAdding(null)}
          onSaved={() => forget("reminder", adding.item.id)}
        />
      )}
      {adding?.kind === "appointment" && (
        <AppointmentDialog
          key={adding.item.id}
          open
          defaults={{
            title: adding.item.title,
            date: isDay(adding.item.date) ? adding.item.date : undefined,
            time: isTime(adding.item.time) ? adding.item.time : undefined,
          }}
          onOpenChange={(o) => !o && setAdding(null)}
          onSaved={() => forget("appointment", adding.item.id)}
        />
      )}
    </section>
  );
}
