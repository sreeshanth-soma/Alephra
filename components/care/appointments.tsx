"use client";

import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { LocalTime } from "@/components/ui/local-time";
import { generateGoogleCalendarLink } from "@/lib/calendar-utils";
import type { CareAppointment } from "@/lib/care/load";
import { formatDate, plural } from "@/lib/reports/format";
import { AddButton, ConfirmDelete, Empty, Field, FormDialog, Section, instantFrom, rowAction, todayHere, useSave } from "./shared";

export type AppointmentDefaults = {
  title?: string;
  date?: string;
  time?: string;
};

export function AppointmentDialog({
  trigger,
  defaults = {},
  open,
  onOpenChange,
  onSaved,
}: {
  trigger?: React.ReactNode;
  defaults?: AppointmentDefaults;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaved?: () => void;
}) {
  const save = useSave();
  return (
    <FormDialog
      trigger={trigger}
      open={open}
      onOpenChange={onOpenChange}
      title="Add an appointment"
      description="Saved to your account, and shown on Home in the 14 days before."
      submit="Save appointment"
      onSubmit={async (form) => {
        const message = await save("/api/appointments", {
          method: "POST",
          json: {
            title: form.get("title"),
            place: form.get("place"),
            notes: form.get("notes"),
            at: instantFrom(String(form.get("date")), String(form.get("time"))),
          },
        });
        if (!message) onSaved?.();
        return message;
      }}
    >
      <Field label="With" htmlFor="ap-title">
        <Input
          id="ap-title"
          name="title"
          required
          maxLength={200}
          defaultValue={defaults.title}
          placeholder="Dr. Rao, nephrology"
          autoComplete="off"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" htmlFor="ap-date">
          <Input id="ap-date" name="date" type="date" required defaultValue={defaults.date ?? todayHere()} />
        </Field>
        <Field label="Time" htmlFor="ap-time">
          <Input id="ap-time" name="time" type="time" required defaultValue={defaults.time} />
        </Field>
      </div>
      <Field label="Place, optional" htmlFor="ap-place">
        <Input id="ap-place" name="place" maxLength={200} placeholder="Apollo Hospital, Jubilee Hills" autoComplete="off" />
      </Field>
      <Field label="Notes, optional" htmlFor="ap-notes">
        <Input id="ap-notes" name="notes" maxLength={1000} placeholder="Bring the last two kidney function reports" autoComplete="off" />
      </Field>
    </FormDialog>
  );
}

/** Google Calendar's "add event" link. Care plan visits were stored as the date and time typed, so they go as floating times. */
function calendarHref(a: CareAppointment, details: string): string | null {
  if (a.at) {
    const start = new Date(a.at);
    return generateGoogleCalendarLink({
      title: a.title,
      description: details || undefined,
      startTime: start,
      endTime: new Date(start.getTime() + 30 * 60_000),
    });
  }
  const [y, m, d] = (a.date ?? "").split("-").map(Number);
  const [h, min] = /^\d{2}:\d{2}$/.test(a.time ?? "") ? a.time!.split(":").map(Number) : [9, 0];
  if (!y || !m || !d) return null;
  const floating = (plus: number) => new Date(Date.UTC(y, m - 1, d, h, min + plus)).toISOString().replace(/[-:]/g, "").slice(0, 15);
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", a.title);
  url.searchParams.set("dates", `${floating(0)}/${floating(30)}`);
  if (details) url.searchParams.set("details", details);
  return url.toString();
}

function AppointmentActions({ a, href }: { a: CareAppointment; href: string | null }) {
  return (
    <div className="flex flex-wrap gap-x-4">
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className={rowAction()}>
          Add to Google Calendar
        </a>
      )}
      <ConfirmDelete
        title="Delete this appointment?"
        description={`Your appointment with ${a.title} will be removed from your account.`}
        action="Delete appointment"
        url={`/api/appointments?id=${encodeURIComponent(a.id)}${a.kind === "visit" ? "&kind=visit" : ""}`}
      />
    </div>
  );
}

const WEEKDAY: Intl.DateTimeFormatOptions = { weekday: "short" };
const DAY: Intl.DateTimeFormatOptions = { day: "numeric" };
const MONTH: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };
const TIME: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };

/** The next appointment, large: its day as a big number beside who, when and where. */
function NextAppointment({ a }: { a: CareAppointment }) {
  const details = [a.place, a.notes].filter(Boolean).join(". ");
  const day = a.date ? new Date(`${a.date}T00:00:00Z`) : null;
  const typed = (o: Intl.DateTimeFormatOptions) => day!.toLocaleDateString("en-IN", { ...o, timeZone: "UTC" });
  return (
    <div className="mt-4 flex gap-5 border-t border-border pt-4">
      <div className="min-w-[64px] text-center">
        <div className="text-[13.5px] text-faint">{a.at ? <LocalTime iso={a.at} options={WEEKDAY} /> : typed(WEEKDAY)}</div>
        <div className="text-[56px] font-light leading-[0.95] tracking-[-0.05em] tabular-nums">
          {a.at ? <LocalTime iso={a.at} options={DAY} /> : typed(DAY)}
        </div>
        <div className="mt-1 text-[13px] text-faint">{a.at ? <LocalTime iso={a.at} options={MONTH} /> : typed(MONTH)}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[17px] font-medium leading-snug tracking-[-0.015em]">{a.title}</div>
        <div className="mt-0.5 text-sm text-muted-foreground">
          {[a.at ? <LocalTime key="t" iso={a.at} options={TIME} /> : a.time, a.place].filter(Boolean).map((x, i) => (
            <span key={i}>
              {i > 0 && ", "}
              {x}
            </span>
          ))}
        </div>
        {a.notes && <div className="mt-1.5 text-[13.5px] text-faint">{a.notes}</div>}
        <div className="mt-2">
          <AppointmentActions a={a} href={calendarHref(a, details)} />
        </div>
      </div>
    </div>
  );
}

function AppointmentRow({ a, past }: { a: CareAppointment; past: boolean }) {
  const details = [a.place, a.notes].filter(Boolean).join(". ");
  const href = past ? null : calendarHref(a, details);
  return (
    <li className="border-t border-border py-3 sm:flex sm:items-start sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className={past ? "text-[15px] text-faint" : "text-[15px] font-medium"}>{a.title}</div>
        <div className="text-[13px] text-faint">
          {a.at ? <LocalTime iso={a.at} /> : `${formatDate(a.date!)}${a.time ? `, ${a.time}` : ""}`}
          {details && `. ${details}`}
        </div>
      </div>
      <AppointmentActions a={a} href={href} />
    </li>
  );
}

export function Appointments({ appointments, now, today }: { appointments: CareAppointment[]; now: number; today: string }) {
  // Visits typed as a date stay upcoming for the whole day; timed appointments until they start.
  const isPast = (a: CareAppointment) => (a.at ? Date.parse(a.at) < now : (a.date ?? "") < today);
  const upcoming = appointments.filter((a) => !isPast(a));
  const past = appointments.filter(isPast).reverse();

  return (
    <Section
      id="appointments"
      title="Appointments"
      description="Each shows on Home in the 14 days before."
      actions={<AppointmentDialog trigger={<AddButton label="Add an appointment" />} />}
    >
      {upcoming.length ? (
        <>
          <NextAppointment a={upcoming[0]} />
          {upcoming.length > 1 && (
            <ul className="mt-4">
              {upcoming.slice(1).map((a) => (
                <AppointmentRow key={a.id} a={a} past={false} />
              ))}
            </ul>
          )}
        </>
      ) : (
        <Empty>None coming up.</Empty>
      )}
      {past.length > 0 && (
        <details className="group mt-3 border-t border-border pt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded text-[13.5px] text-faint hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {plural(past.length, "past appointment")}
            <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul>
            {past.map((a) => (
              <AppointmentRow key={a.id} a={a} past />
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}
